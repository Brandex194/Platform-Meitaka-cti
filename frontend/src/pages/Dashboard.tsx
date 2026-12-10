import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { getRoles } from '../lib/keycloak'
import { LevelBadge } from '../components/LevelBadge'
import { WhyScore } from '../exposure/WhyScore'
import { ExposureResult } from '../exposure/ExposureResult'
import { TenantOverview } from '../dashboard/TenantOverview'
import { IocMatches } from '../dashboard/IocMatches'
import type { ExposureAsset, ExposureJob, RiskClient, TenantExposureSummary } from '../types'

export function Dashboard() {
  const isSuperAdmin = getRoles().includes('super_admin')
  const [selected, setSelected] = useState<RiskClient | null>(null)
  const [selectedTenant, setSelectedTenant] = useState<TenantExposureSummary | null>(null)
  const [job, setJob] = useState<ExposureJob | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [analysisError, setAnalysisError] = useState<string | null>(null)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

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

  function stopPolling() {
    if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null }
  }

  // When a client is selected, auto-run exposure analysis
  useEffect(() => {
    if (!selected || isSuperAdmin) return
    setJob(null)
    setAnalysisError(null)
    setAnalyzing(true)
    stopPolling()

    ;(async () => {
      try {
        // Prefer last completed result to avoid redundant re-runs
        const last = await api.exposure.last().catch(() => null)
        if (last?.status === 'completed' && last.result) {
          setJob(last)
          setAnalyzing(false)
          return
        }
        // Trigger fresh analysis
        const { job_id } = await api.exposure.analyze()
        setJob({ job_id, tenant_id: '', status: 'queued' })
        pollRef.current = setInterval(async () => {
          try {
            const j = await api.exposure.job(job_id)
            setJob(j)
            if (j.status === 'completed' || j.status === 'failed') {
              stopPolling()
              setAnalyzing(false)
            }
          } catch (e) {
            setAnalysisError(String(e))
            stopPolling()
            setAnalyzing(false)
          }
        }, 2000)
      } catch (e) {
        setAnalysisError(String(e))
        setAnalyzing(false)
      }
    })()

    return stopPolling
  }, [selected?.id])

  if (isLoading) {
    return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 200, color: 'var(--text3)', fontSize: '.85rem', fontFamily: 'var(--mono)' }}>Caricamento…</div>
  }
  if (error || !data) {
    return <div style={{ background: 'rgba(244,63,94,.08)', border: '1px solid rgba(244,63,94,.2)', color: 'var(--critical)', padding: '10px 14px', borderRadius: 'var(--r-sm)', fontSize: '.82rem' }}>Errore nel caricamento della dashboard.</div>
  }

  const clients = data.risk_clients
  const iocMatches = data.ioc_matches

  // Find the selected client's exposure asset in the completed result
  const exposureAsset: ExposureAsset | undefined = selected && job?.status === 'completed' && job.result
    ? job.result.assets.find(a => a.id === selected.id)
    : undefined

  return (
    <div data-testid="dashboard">
      {/* Super admin: TenantOverview + inline exposure panel */}
      {isSuperAdmin ? (
        <div style={{ display: 'flex', gap: 14, height: 'calc(100vh - 120px)', overflow: 'hidden' }}>
          <div style={{ flex: selectedTenant ? '0 0 auto' : '1', maxWidth: selectedTenant ? 700 : '100%', overflowY: 'auto' }}>
            {tenantsExposure ? <TenantOverview data={tenantsExposure} onSelect={t => setSelectedTenant(prev => prev?.id === t.id ? null : t)} /> : null}
          </div>
          {selectedTenant && (
            <div style={{ flex: 1, overflowY: 'auto', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <div>
                  {selectedTenant.exposure && <LevelBadge level={selectedTenant.exposure.tenant_effective_level} />}
                  <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text)', margin: '6px 0 2px' }}>{selectedTenant.name}</h2>
                  <span style={{ fontSize: '.72rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>Exposure Analysis</span>
                </div>
                <button onClick={() => setSelectedTenant(null)} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', fontSize: '1rem' }}>✕</button>
              </div>
              {selectedTenant.exposure ? (
                <ExposureResult result={selectedTenant.exposure} />
              ) : (
                <p style={{ fontSize: '.82rem', color: 'var(--text3)' }}>Nessuna analisi disponibile per questo tenant.</p>
              )}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* KPI strip */}
          <div style={{ display: 'flex', borderRadius: 'var(--r-md)', overflow: 'hidden', border: '1px solid var(--border)', borderTopColor: 'rgba(255,255,255,.10)', marginBottom: 14 }}>
            {[
              { label: 'Asset a rischio', val: clients.length, color: 'var(--medium)' },
              { label: 'IOC match', val: iocMatches.length, color: 'var(--accent)' },
            ].map((k, i, arr) => (
              <div key={k.label} style={{ flex: 1, padding: '10px 16px', background: 'var(--bg2)', borderRight: i < arr.length - 1 ? '1px solid var(--border)' : 'none', display: 'flex', alignItems: 'baseline', gap: 10 }}>
                <span style={{ fontFamily: 'var(--mono)', fontSize: '1.55rem', fontWeight: 700, color: k.color, lineHeight: 1 }}>{k.val}</span>
                <span style={{ fontSize: '.72rem', color: 'var(--text3)', fontWeight: 400 }}>{k.label}</span>
              </div>
            ))}
          </div>

          {/* Client list + inline exposure panel */}
          <div style={{ display: 'flex', gap: 14, height: 'calc(100vh - 200px)', overflow: 'hidden' }}>
            {/* Left: client cards */}
            <div style={{ flex: selected ? '0 0 300px' : '1', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                <h1 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)' }}>Clienti a rischio</h1>
                <span style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', color: 'var(--text3)' }}>{clients.length} asset</span>
              </div>

              {clients.length === 0 && (
                <p style={{ fontSize: '.82rem', color: 'var(--text3)' }}>Nessun asset a rischio rilevato.</p>
              )}

              {clients.map(c => (
                <div
                  key={c.id}
                  className="cti-card"
                  onClick={() => setSelected(selected?.id === c.id ? null : c)}
                  style={{ padding: '11px 14px', cursor: 'pointer', borderLeft: `2px solid ${selected?.id === c.id ? 'var(--accent)' : 'var(--medium)'}` }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <span style={{ fontWeight: 600, color: 'var(--text)', fontSize: '.86rem', flex: 1 }}>{c.name}</span>
                    <LevelBadge level={c.level} />
                  </div>
                  <div style={{ display: 'flex', gap: 12, fontSize: '.71rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>
                    {c.score != null && (
                      <span>score <span style={{ color: 'var(--text2)', fontWeight: 600 }}>{(c.score * 100).toFixed(0)}</span>/100</span>
                    )}
                    {c.reachability && <span>{c.reachability}</span>}
                  </div>
                </div>
              ))}
            </div>

            {/* Right: inline exposure analysis panel */}
            {selected && (
              <div style={{ flex: 1, overflowY: 'auto', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* Header */}
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                  <div>
                    <LevelBadge level={selected.level} />
                    <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text)', margin: '6px 0 2px' }}>{selected.name}</h2>
                    <span style={{ fontSize: '.72rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>Exposure Analysis</span>
                  </div>
                  <button onClick={() => { setSelected(null); stopPolling() }} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', fontSize: '1rem' }}>✕</button>
                </div>

                {/* Analisi in corso */}
                {analyzing && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--accent)', fontSize: '.82rem', fontFamily: 'var(--mono)' }}>
                    <span style={{ display: 'inline-block', animation: 'spin 1s linear infinite', fontSize: '1rem' }}>⟳</span>
                    {job?.status === 'queued' ? 'In coda…' : 'Analisi in corso…'}
                  </div>
                )}

                {/* Errore */}
                {analysisError && (
                  <div style={{ background: 'rgba(244,63,94,.08)', border: '1px solid rgba(244,63,94,.2)', color: 'var(--critical)', padding: '8px 12px', borderRadius: 'var(--r-sm)', fontSize: '.8rem' }}>
                    {analysisError}
                  </div>
                )}

                {/* Job fallito */}
                {job?.status === 'failed' && (
                  <div style={{ color: 'var(--critical)', fontSize: '.82rem' }}>{job.error ?? 'Analisi fallita.'}</div>
                )}

                {/* Risultato: dati dell'asset specifico */}
                {exposureAsset && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {/* Score summary */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                      {[
                        { l: 'Score', v: (exposureAsset.score * 100).toFixed(0) + '/100' },
                        { l: 'Raggiungibilità', v: exposureAsset.reachability },
                        { l: 'Criticità', v: String(exposureAsset.criticality) },
                      ].map(r => (
                        <div key={r.l} style={{ background: 'var(--bg3)', borderRadius: 'var(--r-sm)', padding: '8px 10px' }}>
                          <div style={{ fontSize: '.63rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 3 }}>{r.l}</div>
                          <div style={{ fontSize: '.82rem', color: 'var(--text)', fontWeight: 500 }}>{r.v}</div>
                        </div>
                      ))}
                    </div>

                    {/* Findings con WhyScore */}
                    <div>
                      <div style={{ fontSize: '.63rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 6 }}>
                        Findings ({exposureAsset.findings.length})
                      </div>
                      {exposureAsset.findings.length === 0 ? (
                        <p style={{ fontSize: '.8rem', color: 'var(--text3)' }}>Nessun finding per questo asset.</p>
                      ) : (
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
                      )}
                    </div>
                  </div>
                )}

                {/* Asset non trovato nel risultato */}
                {!analyzing && job?.status === 'completed' && !exposureAsset && (
                  <p style={{ fontSize: '.8rem', color: 'var(--text3)' }}>
                    Questo asset non è incluso nel risultato dell'analisi.
                  </p>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
