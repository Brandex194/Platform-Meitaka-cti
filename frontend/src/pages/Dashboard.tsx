import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { getRoles } from '../lib/keycloak'
import { LevelBadge } from '../components/LevelBadge'
import { WhyScore } from '../exposure/WhyScore'
import { ExposureResult } from '../exposure/ExposureResult'
import type { ExposureAsset, ExposureJob, RiskClient, TenantExposureSummary } from '../types'

/* ─── Super admin view ──────────────────────────────────────── */

function AdminDashboard({ data }: { data: TenantExposureSummary[] }) {
  const [selected, setSelected] = useState<TenantExposureSummary | null>(null)

  const withData = data.filter(d => d.exposure)
  const critical  = withData.filter(d => (d.exposure!.tenant_score ?? 0) >= 80).length
  const avgScore  = withData.length
    ? Math.round(withData.reduce((s, d) => s + (d.exposure?.tenant_score ?? 0), 0) / withData.length)
    : 0
  const sorted = [...data].sort((a, b) => (b.exposure?.tenant_score ?? -1) - (a.exposure?.tenant_score ?? -1))

  return (
    <div style={{ display: 'flex', gap: 14, height: 'calc(100vh - 100px)', overflow: 'hidden' }}>
      {/* Left pane */}
      <div style={{ flex: selected ? '0 0 340px' : '1', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <h1 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)' }}>Clienti monitorati</h1>
          <span style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', color: 'var(--text3)' }}>{data.length} tenant</span>
        </div>

        {/* KPI strip — 3 cards, same as Actors */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8, marginBottom: 8 }}>
          {[
            { label: 'Clienti', val: data.length, color: 'var(--accent)' },
            { label: 'Rischio critico', val: critical, color: critical ? 'var(--critical)' : 'var(--text3)' },
            { label: 'Score medio', val: avgScore || '—', color: 'var(--medium)' },
          ].map(k => (
            <div key={k.label} className="cti-card" style={{ padding: 12 }}>
              <div style={{ fontFamily: 'var(--mono)', fontSize: '1.6rem', fontWeight: 600, color: k.color, lineHeight: 1, marginBottom: 2 }}>{k.val}</div>
              <div style={{ fontSize: '.67rem', color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.05em' }}>{k.label}</div>
            </div>
          ))}
        </div>

        {/* Card list */}
        {sorted.map(t => {
          const score = t.exposure?.tenant_score ?? null
          const level = t.exposure?.tenant_effective_level ?? null
          const isSelected = selected?.id === t.id
          return (
            <div key={t.id} className="cti-card"
              onClick={() => setSelected(isSelected ? null : t)}
              style={{ padding: '11px 14px', borderLeft: `2px solid ${isSelected ? 'var(--accent)' : 'var(--high)'}`, cursor: 'pointer' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
                <span style={{ fontWeight: 600, color: 'var(--text)', fontSize: '.86rem', flex: 1 }}>{t.name}</span>
                {level && <LevelBadge level={level} />}
                {score != null && (
                  <span style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', color: 'var(--text3)', background: 'var(--bg4)', padding: '1px 6px', borderRadius: 3 }}>
                    {score}/100
                  </span>
                )}
              </div>
              {t.exposure ? (
                <div style={{ fontSize: '.71rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>
                  {t.exposure.total_assets} asset · N {t.exposure.domain_scores?.network ?? '—'} · A {t.exposure.domain_scores?.application ?? '—'} · I {t.exposure.domain_scores?.identity ?? '—'}
                </div>
              ) : (
                <div style={{ fontSize: '.71rem', color: 'var(--text4)', fontFamily: 'var(--mono)' }}>Nessuna analisi</div>
              )}
            </div>
          )
        })}
      </div>

      {/* Right panel */}
      {selected && (
        <div style={{ flex: 1, overflowY: 'auto', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <div>
              {selected.exposure && <LevelBadge level={selected.exposure.tenant_effective_level} />}
              <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text)', margin: '6px 0 2px' }}>{selected.name}</h2>
            </div>
            <button onClick={() => setSelected(null)} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', fontSize: '1rem' }}>✕</button>
          </div>
          {selected.exposure ? (
            <ExposureResult result={selected.exposure} />
          ) : (
            <p style={{ fontSize: '.82rem', color: 'var(--text3)' }}>Nessuna analisi disponibile.</p>
          )}
        </div>
      )}
    </div>
  )
}

/* ─── Tenant view ───────────────────────────────────────────── */

function TenantDashboard({ clients, iocCount }: { clients: RiskClient[]; iocCount: number }) {
  const [selected, setSelected] = useState<RiskClient | null>(null)
  const [job, setJob] = useState<ExposureJob | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [analysisError, setAnalysisError] = useState<string | null>(null)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  function stopPolling() {
    if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null }
  }

  useEffect(() => {
    if (!selected) return
    setJob(null); setAnalysisError(null); setAnalyzing(true); stopPolling()

    ;(async () => {
      try {
        const last = await api.exposure.last().catch(() => null)
        if (last?.status === 'completed' && last.result) {
          setJob(last); setAnalyzing(false); return
        }
        const { job_id } = await api.exposure.analyze()
        setJob({ job_id, tenant_id: '', status: 'queued' })
        pollRef.current = setInterval(async () => {
          try {
            const j = await api.exposure.job(job_id)
            setJob(j)
            if (j.status === 'completed' || j.status === 'failed') { stopPolling(); setAnalyzing(false) }
          } catch (e) { setAnalysisError(String(e)); stopPolling(); setAnalyzing(false) }
        }, 2000)
      } catch (e) { setAnalysisError(String(e)); setAnalyzing(false) }
    })()

    return stopPolling
  }, [selected?.id])

  const critical = clients.filter(c => c.level === 'critical').length
  const exposureAsset: ExposureAsset | undefined = selected && job?.status === 'completed' && job.result
    ? job.result.assets.find(a => a.id === selected.id)
    : undefined

  return (
    <div style={{ display: 'flex', gap: 14, height: 'calc(100vh - 100px)', overflow: 'hidden' }}>
      {/* Left pane */}
      <div style={{ flex: selected ? '0 0 340px' : '1', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <h1 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)' }}>Clienti a rischio</h1>
          <span style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', color: 'var(--text3)' }}>{clients.length} asset</span>
        </div>

        {/* KPI strip — 3 cards, same as Actors */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8, marginBottom: 8 }}>
          {[
            { label: 'A rischio', val: clients.length, color: 'var(--accent)' },
            { label: 'Critici', val: critical, color: critical ? 'var(--critical)' : 'var(--text3)' },
            { label: 'IOC match', val: iocCount, color: iocCount ? 'var(--high)' : 'var(--text3)' },
          ].map(k => (
            <div key={k.label} className="cti-card" style={{ padding: 12 }}>
              <div style={{ fontFamily: 'var(--mono)', fontSize: '1.6rem', fontWeight: 600, color: k.color, lineHeight: 1, marginBottom: 2 }}>{k.val}</div>
              <div style={{ fontSize: '.67rem', color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.05em' }}>{k.label}</div>
            </div>
          ))}
        </div>

        {clients.length === 0 && (
          <p style={{ color: 'var(--text3)', fontSize: '.82rem' }}>Nessun asset a rischio rilevato.</p>
        )}

        {/* Card list */}
        {clients.map(c => {
          const isSelected = selected?.id === c.id
          return (
            <div key={c.id} className="cti-card"
              onClick={() => setSelected(isSelected ? null : c)}
              style={{ padding: '11px 14px', borderLeft: `2px solid ${isSelected ? 'var(--accent)' : 'var(--medium)'}`, cursor: 'pointer' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
                <span style={{ fontWeight: 600, color: 'var(--text)', fontSize: '.86rem', flex: 1 }}>{c.name}</span>
                <LevelBadge level={c.level} />
              </div>
              <div style={{ fontSize: '.71rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>
                {c.score != null ? `score ${(c.score * 100).toFixed(0)}/100` : 'nessun punteggio'}
                {c.reachability ? ` · ${c.reachability}` : ''}
              </div>
            </div>
          )
        })}
      </div>

      {/* Right panel: inline exposure analysis */}
      {selected && (
        <div style={{ flex: 1, overflowY: 'auto', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <div>
              <LevelBadge level={selected.level} />
              <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text)', margin: '6px 0 2px' }}>{selected.name}</h2>
              <span style={{ fontSize: '.72rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>Exposure Analysis</span>
            </div>
            <button onClick={() => { setSelected(null); stopPolling() }} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', fontSize: '1rem' }}>✕</button>
          </div>

          {/* Analyzing spinner */}
          {analyzing && (
            <div style={{ color: 'var(--accent)', fontSize: '.82rem', fontFamily: 'var(--mono)' }}>
              {job?.status === 'queued' ? '⟳ In coda…' : '⟳ Analisi in corso…'}
            </div>
          )}

          {/* Error */}
          {analysisError && (
            <div style={{ background: 'rgba(244,63,94,.08)', border: '1px solid rgba(244,63,94,.2)', color: 'var(--critical)', padding: '8px 12px', borderRadius: 'var(--r-sm)', fontSize: '.8rem' }}>
              {analysisError}
            </div>
          )}
          {job?.status === 'failed' && (
            <div style={{ color: 'var(--critical)', fontSize: '.82rem' }}>{job.error ?? 'Analisi fallita.'}</div>
          )}

          {/* Asset exposure result */}
          {exposureAsset && (
            <>
              {/* Stats 2×2 — same as Actors detail */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {[
                  { l: 'Score esposizione', v: `${(exposureAsset.score * 100).toFixed(0)}/100` },
                  { l: 'Raggiungibilità', v: exposureAsset.reachability },
                  { l: 'Criticità', v: String(exposureAsset.criticality) },
                  { l: 'Findings', v: exposureAsset.findings.length },
                ].map(r => (
                  <div key={r.l} style={{ background: 'var(--bg3)', borderRadius: 'var(--r-sm)', padding: '8px 10px' }}>
                    <div style={{ fontSize: '.63rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 3 }}>{r.l}</div>
                    <div style={{ fontSize: '.82rem', color: 'var(--text)', fontWeight: 500 }}>{r.v}</div>
                  </div>
                ))}
              </div>

              {/* Findings + WhyScore */}
              {exposureAsset.findings.length > 0 && (
                <div>
                  <div style={{ fontSize: '.63rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 6 }}>Findings</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {exposureAsset.findings.map(f => (
                      <div key={f.id} style={{ background: 'var(--bg3)', borderRadius: 'var(--r-sm)', padding: '10px 12px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                          <LevelBadge level={f.level} />
                          <span style={{ fontSize: '.7rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>{f.id.slice(0, 8)}</span>
                        </div>
                        <WhyScore why={f.why} findingId={f.id} />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {exposureAsset.findings.length === 0 && (
                <div style={{ background: 'var(--bg3)', borderRadius: 'var(--r-sm)', padding: '10px 12px' }}>
                  <p style={{ fontSize: '.81rem', color: 'var(--text2)', margin: 0 }}>Nessun finding per questo asset.</p>
                </div>
              )}
            </>
          )}

          {/* Asset not in result */}
          {!analyzing && job?.status === 'completed' && !exposureAsset && (
            <div style={{ background: 'var(--bg3)', borderRadius: 'var(--r-sm)', padding: '10px 12px' }}>
              <p style={{ fontSize: '.81rem', color: 'var(--text3)', margin: 0 }}>
                Questo asset non è incluso nel risultato dell'analisi corrente.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/* ─── Root Dashboard ────────────────────────────────────────── */

export function Dashboard() {
  const isSuperAdmin = getRoles().includes('super_admin')

  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: api.dashboard.summary,
    refetchInterval: 60_000,
  })

  const { data: tenantsExposure } = useQuery({
    queryKey: ['tenants-exposure-overview'],
    queryFn: api.exposure.allTenants,
    enabled: isSuperAdmin,
    refetchInterval: 120_000,
  })

  if (isLoading) {
    return <div style={{ color: 'var(--text3)', fontSize: '.85rem', fontFamily: 'var(--mono)', padding: 20 }}>Caricamento…</div>
  }
  if (error || !data) {
    return <div style={{ background: 'rgba(244,63,94,.08)', border: '1px solid rgba(244,63,94,.2)', color: 'var(--critical)', padding: '10px 14px', borderRadius: 'var(--r-sm)', fontSize: '.82rem' }}>Errore nel caricamento della dashboard.</div>
  }

  if (isSuperAdmin) {
    return <AdminDashboard data={tenantsExposure ?? []} />
  }

  return <TenantDashboard clients={data.risk_clients} iocCount={data.ioc_matches.length} />
}
