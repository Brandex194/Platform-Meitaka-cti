import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { getRoles } from '../lib/keycloak'
import { LevelBadge } from '../components/LevelBadge'
import { TenantOverview } from '../dashboard/TenantOverview'
import { IocMatches } from '../dashboard/IocMatches'
import type { RiskClient } from '../types'

export function Dashboard() {
  const navigate = useNavigate()
  const isSuperAdmin = getRoles().includes('super_admin')
  const [selected, setSelected] = useState<RiskClient | null>(null)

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
    return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 200, color: 'var(--text3)', fontSize: '.85rem', fontFamily: 'var(--mono)' }}>Caricamento…</div>
  }

  if (error || !data) {
    return <div style={{ background: 'rgba(244,63,94,.08)', border: '1px solid rgba(244,63,94,.2)', color: 'var(--critical)', padding: '10px 14px', borderRadius: 'var(--r-sm)', fontSize: '.82rem' }}>Errore nel caricamento della dashboard.</div>
  }

  const clients = data.risk_clients
  const iocMatches = data.ioc_matches
  const clientIocs = selected ? iocMatches.filter(m => m.asset_id === selected.id) : []

  const fmt = (d: string | null) => d ? new Date(d).toLocaleDateString('it-IT') : '—'

  return (
    <div data-testid="dashboard">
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

      {isSuperAdmin ? (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          {tenantsExposure ? <TenantOverview data={tenantsExposure} /> : null}
          <IocMatches data={iocMatches} />
        </div>
      ) : (
        /* Clients list + detail panel — same pattern as Threat Actors */
        <div style={{ display: 'flex', gap: 14, height: 'calc(100vh - 160px)', overflow: 'hidden' }}>
          {/* Left: client cards */}
          <div style={{ flex: selected ? '0 0 320px' : '1', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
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
                style={{
                  padding: '11px 14px', cursor: 'pointer',
                  borderLeft: `2px solid ${selected?.id === c.id ? 'var(--accent)' : 'var(--medium)'}`,
                }}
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

          {/* Right: detail panel */}
          {selected && (
            <div style={{ flex: 1, overflowY: 'auto', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <div>
                  <LevelBadge level={selected.level} />
                  <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text)', margin: '6px 0 2px' }}>{selected.name}</h2>
                </div>
                <button onClick={() => setSelected(null)} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', fontSize: '1rem' }}>✕</button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {[
                  { l: 'Score esposizione', v: selected.score != null ? `${(selected.score * 100).toFixed(0)}/100` : '—' },
                  { l: 'Raggiungibilità', v: selected.reachability ?? '—' },
                  { l: 'Criticità', v: selected.criticality != null ? String(selected.criticality) : '—' },
                  { l: 'Calcolato il', v: fmt(selected.computed_at) },
                ].map(r => (
                  <div key={r.l} style={{ background: 'var(--bg3)', borderRadius: 'var(--r-sm)', padding: '8px 10px' }}>
                    <div style={{ fontSize: '.63rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 3 }}>{r.l}</div>
                    <div style={{ fontSize: '.82rem', color: 'var(--text)', fontWeight: 500 }}>{r.v}</div>
                  </div>
                ))}
              </div>

              {clientIocs.length > 0 && (
                <div>
                  <div style={{ fontSize: '.63rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 6 }}>IOC match</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {clientIocs.slice(0, 5).map(m => (
                      <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg3)', borderRadius: 'var(--r-sm)', padding: '5px 8px' }}>
                        <LevelBadge level={m.level} />
                        <span style={{ flex: 1, fontSize: '.75rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>
                          {m.sources.map(s => s.type).join(', ')}
                        </span>
                        <span style={{ fontSize: '.67rem', color: 'var(--text4)' }}>{new Date(m.created_at).toLocaleDateString('it-IT')}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button
                onClick={() => navigate('/exposure')}
                style={{ marginTop: 'auto', background: 'var(--accent2)', color: '#000', border: 'none', borderRadius: 'var(--r-xs)', padding: '8px 14px', fontSize: '.82rem', cursor: 'pointer', fontWeight: 600 }}
              >
                Analisi Exposure completa →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
