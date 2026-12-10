import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { LevelBadge } from '../components/LevelBadge'
import type { Level } from '../types'

const REACH_LABEL: Record<string, string> = {
  internet: 'Internet', dmz: 'DMZ', partner: 'Partner', internal: 'Interno',
}
const CRIT_LABEL: Record<number, string> = { 1: 'P1', 2: 'P2', 3: 'P3', 4: 'P4', 5: 'P5' }
const REACH_COLOR: Record<string, string> = {
  internet: 'var(--critical)', dmz: 'var(--high)', partner: 'var(--medium)', internal: 'var(--low)',
}

type AssetItem = {
  id: string; name: string; reachability: string | null; criticality: number | null
  client?: string; demoScore?: { score: number; level: Level }
}

const DEMO_ASSETS: AssetItem[] = [
  { id: 'demo-a1', name: 'finance-app.betafinance.it', reachability: 'internet', criticality: 1, client: 'Beta Finance',      demoScore: { score: 91, level: 'critical' } },
  { id: 'demo-a2', name: 'payment-gw.betafinance.it',  reachability: 'internet', criticality: 1, client: 'Beta Finance',      demoScore: { score: 72, level: 'high'     } },
  { id: 'demo-a3', name: 'erp-portal.acmecorp.com',    reachability: 'dmz',      criticality: 2, client: 'ACME Corp',         demoScore: { score: 65, level: 'high'     } },
  { id: 'demo-a4', name: 'dev-server.acmecorp.com',    reachability: 'internal', criticality: 3, client: 'ACME Corp',         demoScore: { score: 32, level: 'medium'   } },
  { id: 'demo-a5', name: 'patient-portal.gamma-h.it',  reachability: 'internet', criticality: 1, client: 'Gamma Healthcare',  demoScore: { score: 78, level: 'critical' } },
  { id: 'demo-a6', name: 'scada-interface.deltaen.it', reachability: 'internet', criticality: 1, client: 'Delta Energy',      demoScore: { score: 88, level: 'critical' } },
  { id: 'demo-a7', name: 'corp-vpn.deltaen.it',        reachability: 'dmz',      criticality: 2, client: 'Delta Energy',      demoScore: { score: 44, level: 'medium'   } },
  { id: 'demo-a8', name: 'ecommerce-fe.epsretail.com', reachability: 'internet', criticality: 2, client: 'Epsilon Retail',    demoScore: { score: 54, level: 'medium'   } },
]

function AssetScore({ id }: { id: string }) {
  const { data: score } = useQuery({
    queryKey: ['asset-score', id],
    queryFn: () => api.assets.score(id),
    staleTime: 60_000,
    enabled: !id.startsWith('demo-'),
  })
  if (!score) return <span style={{ color: 'var(--text4)', fontSize: '.72rem', fontFamily: 'var(--mono)' }}>—</span>
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <LevelBadge level={score.level} />
      <span style={{ fontFamily: 'var(--mono)', fontSize: '.75rem', color: 'var(--text2)' }}>
        {(score.score * 100).toFixed(0)}<span style={{ color: 'var(--text4)' }}>/100</span>
      </span>
    </div>
  )
}

function DemoAssetScore({ s }: { s: { score: number; level: Level } }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <LevelBadge level={s.level} />
      <span style={{ fontFamily: 'var(--mono)', fontSize: '.75rem', color: 'var(--text2)' }}>
        {s.score}<span style={{ color: 'var(--text4)' }}>/100</span>
      </span>
    </div>
  )
}

export function Assets() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['assets'],
    queryFn: api.assets.list,
  })
  const [selected, setSelected] = useState<AssetItem | null>(null)

  const isDemo = !isLoading && (data?.length ?? 0) === 0
  const items: AssetItem[] = isDemo ? DEMO_ASSETS : (data ?? []).map(a => ({ id: a.id, name: a.name, reachability: a.reachability, criticality: a.criticality }))

  const internetCount = items.filter(a => a.reachability === 'internet').length
  const p1Count = items.filter(a => a.criticality === 1).length

  return (
    <div data-testid="assets-page" style={{ display: 'flex', gap: 14, height: 'calc(100vh - 100px)', overflow: 'hidden' }}>
      <div style={{ flex: selected ? '0 0 340px' : '1', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <h1 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)' }}>Asset</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {isDemo && <span style={{ fontSize: '.62rem', color: 'var(--medium)', fontFamily: 'var(--mono)', background: 'rgba(234,179,8,.08)', padding: '1px 6px', borderRadius: 3, border: '1px solid rgba(234,179,8,.2)' }}>demo</span>}
            <span style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', color: 'var(--text3)' }}>{items.length} asset</span>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8, marginBottom: 8 }}>
          {[
            { label: 'Totale', val: items.length, color: 'var(--accent)' },
            { label: 'Internet-facing', val: internetCount, color: internetCount ? 'var(--high)' : 'var(--text3)' },
            { label: 'Criticità P1', val: p1Count, color: p1Count ? 'var(--critical)' : 'var(--text3)' },
          ].map(k => (
            <div key={k.label} className="cti-card" style={{ padding: 12 }}>
              <div style={{ fontFamily: 'var(--mono)', fontSize: '1.6rem', fontWeight: 600, color: k.color, lineHeight: 1, marginBottom: 2 }}>{k.val}</div>
              <div style={{ fontSize: '.67rem', color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.05em' }}>{k.label}</div>
            </div>
          ))}
        </div>

        {isLoading && <p style={{ color: 'var(--text3)', fontSize: '.82rem', fontFamily: 'var(--mono)' }}>Caricamento…</p>}
        {error && <p style={{ color: 'var(--critical)', fontSize: '.82rem' }}>Errore nel caricamento.</p>}

        {items.map(a => {
          const isSelected = selected?.id === a.id
          const reachColor = a.reachability ? (REACH_COLOR[a.reachability] ?? 'var(--text3)') : 'var(--border2)'
          return (
            <div key={a.id} className="cti-card"
              onClick={() => setSelected(isSelected ? null : a)}
              style={{ padding: '11px 14px', borderLeft: `2px solid ${isSelected ? 'var(--accent)' : reachColor}`, cursor: 'pointer' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <span style={{ fontWeight: 600, color: 'var(--text)', fontSize: '.86rem', flex: 1 }}>{a.name}</span>
                {a.criticality != null && (
                  <span style={{ fontFamily: 'var(--mono)', fontSize: '.68rem', color: 'var(--text3)', background: 'var(--bg4)', padding: '1px 6px', borderRadius: 3 }}>
                    {CRIT_LABEL[a.criticality] ?? a.criticality}
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {a.reachability && (
                  <div style={{ fontSize: '.71rem', color: reachColor, fontFamily: 'var(--mono)' }}>
                    {REACH_LABEL[a.reachability] ?? a.reachability}
                  </div>
                )}
                {a.client && (
                  <div style={{ fontSize: '.71rem', color: 'var(--text4)', fontFamily: 'var(--mono)' }}>· {a.client}</div>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {selected && (
        <div style={{ flex: 1, overflowY: 'auto', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: '.63rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 4 }}>Asset</div>
              <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text)', margin: 0 }}>{selected.name}</h2>
              {selected.client && <div style={{ fontSize: '.72rem', color: 'var(--accent)', marginTop: 3, opacity: .7 }}>{selected.client}</div>}
            </div>
            <button onClick={() => setSelected(null)} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', fontSize: '1rem' }}>✕</button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {[
              { l: 'Raggiungibilità', v: selected.reachability ? (REACH_LABEL[selected.reachability] ?? selected.reachability) : '—' },
              { l: 'Criticità', v: selected.criticality != null ? (CRIT_LABEL[selected.criticality] ?? String(selected.criticality)) : '—' },
            ].map(r => (
              <div key={r.l} style={{ background: 'var(--bg3)', borderRadius: 'var(--r-sm)', padding: '8px 10px' }}>
                <div style={{ fontSize: '.63rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 3 }}>{r.l}</div>
                <div style={{ fontSize: '.82rem', color: 'var(--text)', fontWeight: 500 }}>{r.v}</div>
              </div>
            ))}
          </div>

          <div>
            <div style={{ fontSize: '.63rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 6 }}>Exposure Score</div>
            {selected.demoScore
              ? <DemoAssetScore s={selected.demoScore} />
              : <AssetScore id={selected.id} />
            }
          </div>
        </div>
      )}
    </div>
  )
}
