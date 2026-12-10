import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { LevelBadge } from '../components/LevelBadge'
import type { Alert } from '../types'

function fmt(iso: string) {
  return new Date(iso).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' })
}

const LEVEL_ORDER: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 }

type AlertItem = Alert & { assetName?: string; client?: string }

const DEMO_ALERTS: AlertItem[] = [
  {
    id: 'demo-al1', tenant_id: 'beta-finance',      entity_type: 'asset', entity_id: 'demo-a1',
    level_from: 'low',    level_to: 'critical', score: 0.91,
    created_at: '2026-12-09T18:44:00Z', why: null,
    assetName: 'finance-app.betafinance.it', client: 'Beta Finance',
  },
  {
    id: 'demo-al2', tenant_id: 'gamma-healthcare',  entity_type: 'asset', entity_id: 'demo-a5',
    level_from: 'medium', level_to: 'critical', score: 0.78,
    created_at: '2026-12-07T14:30:00Z', why: null,
    assetName: 'patient-portal.gamma-h.it', client: 'Gamma Healthcare',
  },
  {
    id: 'demo-al3', tenant_id: 'delta-energy',      entity_type: 'asset', entity_id: 'demo-a6',
    level_from: 'low',    level_to: 'critical', score: 0.88,
    created_at: '2026-12-06T11:00:00Z', why: null,
    assetName: 'scada-interface.deltaen.it', client: 'Delta Energy',
  },
  {
    id: 'demo-al4', tenant_id: 'beta-finance',      entity_type: 'asset', entity_id: 'demo-a2',
    level_from: 'medium', level_to: 'high',     score: 0.72,
    created_at: '2026-12-08T09:00:00Z', why: null,
    assetName: 'payment-gw.betafinance.it', client: 'Beta Finance',
  },
  {
    id: 'demo-al5', tenant_id: 'acme-corp',         entity_type: 'asset', entity_id: 'demo-a3',
    level_from: 'low',    level_to: 'high',     score: 0.65,
    created_at: '2026-12-08T14:30:00Z', why: null,
    assetName: 'erp-portal.acmecorp.com', client: 'ACME Corp',
  },
  {
    id: 'demo-al6', tenant_id: 'epsilon-retail',    entity_type: 'asset', entity_id: 'demo-a8',
    level_from: 'low',    level_to: 'medium',   score: 0.54,
    created_at: '2026-12-05T16:20:00Z', why: null,
    assetName: 'ecommerce-fe.epsretail.com', client: 'Epsilon Retail',
  },
]

const LEVEL_BORDER: Record<string, string> = {
  critical: 'var(--critical)', high: 'var(--high)', medium: 'var(--medium)', low: 'var(--low)',
}

export function Alerts() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['alerts'],
    queryFn: api.alerts.list,
    refetchInterval: 30_000,
  })
  const [selected, setSelected] = useState<AlertItem | null>(null)

  const isDemo = !isLoading && (data?.length ?? 0) === 0

  const items: AlertItem[] = (isDemo ? DEMO_ALERTS : (data ?? []) as AlertItem[]).sort((a, b) =>
    (LEVEL_ORDER[a.level_to] ?? 9) - (LEVEL_ORDER[b.level_to] ?? 9)
  )

  const critical = items.filter(a => a.level_to === 'critical').length
  const high = items.filter(a => a.level_to === 'high').length

  return (
    <div data-testid="alerts-page" style={{ display: 'flex', gap: 14, height: 'calc(100vh - 100px)', overflow: 'hidden' }}>
      <div style={{ flex: selected ? '0 0 340px' : '1', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <h1 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)' }}>Alert</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {isDemo && <span style={{ fontSize: '.62rem', color: 'var(--medium)', fontFamily: 'var(--mono)', background: 'rgba(234,179,8,.08)', padding: '1px 6px', borderRadius: 3, border: '1px solid rgba(234,179,8,.2)' }}>demo</span>}
            <span style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', color: 'var(--text3)' }}>{items.length} alert</span>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8, marginBottom: 8 }}>
          {[
            { label: 'Totale', val: items.length, color: 'var(--accent)' },
            { label: 'Critici', val: critical, color: critical ? 'var(--critical)' : 'var(--text3)' },
            { label: 'Alti', val: high, color: high ? 'var(--high)' : 'var(--text3)' },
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
          const borderColor = LEVEL_BORDER[a.level_to] ?? 'var(--medium)'
          return (
            <div key={a.id} className="cti-card"
              onClick={() => setSelected(isSelected ? null : a)}
              style={{ padding: '11px 14px', borderLeft: `2px solid ${isSelected ? 'var(--accent)' : borderColor}`, cursor: 'pointer' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <LevelBadge level={a.level_to} />
                <span style={{ fontWeight: 600, color: 'var(--text)', fontSize: '.86rem', flex: 1 }}>
                  {(a as AlertItem).assetName ?? a.entity_type}
                </span>
                <span style={{ fontFamily: 'var(--mono)', fontSize: '.68rem', color: 'var(--text3)' }}>{fmt(a.created_at)}</span>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                {a.level_from && (
                  <div style={{ fontSize: '.71rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>
                    {a.level_from} → {a.level_to}
                  </div>
                )}
                {(a as AlertItem).client && (
                  <div style={{ fontSize: '.71rem', color: 'var(--text4)', fontFamily: 'var(--mono)' }}>
                    · {(a as AlertItem).client}
                  </div>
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
              <LevelBadge level={selected.level_to} />
              <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text)', margin: '6px 0 2px' }}>
                {selected.assetName ?? selected.entity_type}
              </h2>
              {selected.client && (
                <div style={{ fontSize: '.72rem', color: 'var(--accent)', opacity: .7 }}>{selected.client}</div>
              )}
              <span style={{ fontSize: '.72rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>Level Change Alert</span>
            </div>
            <button onClick={() => setSelected(null)} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', fontSize: '1rem' }}>✕</button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {[
              { l: 'Livello precedente', v: selected.level_from ?? '—' },
              { l: 'Livello attuale',    v: selected.level_to },
              { l: 'Score',             v: `${(selected.score * 100).toFixed(0)}/100` },
              { l: 'Data',              v: fmt(selected.created_at) },
            ].map(r => (
              <div key={r.l} style={{ background: 'var(--bg3)', borderRadius: 'var(--r-sm)', padding: '8px 10px' }}>
                <div style={{ fontSize: '.63rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 3 }}>{r.l}</div>
                <div style={{ fontSize: '.82rem', color: 'var(--text)', fontWeight: 500 }}>{r.v}</div>
              </div>
            ))}
          </div>

          {selected.level_from && (
            <div style={{ background: 'var(--bg3)', borderRadius: 'var(--r-sm)', padding: '10px 14px', borderLeft: `3px solid ${LEVEL_BORDER[selected.level_to] ?? 'var(--high)'}` }}>
              <div style={{ fontSize: '.79rem', color: 'var(--text2)' }}>
                Il livello di rischio è cambiato da <strong>{selected.level_from}</strong> a <strong>{selected.level_to}</strong>.
                {selected.client && <> Monitorare subito l'asset per <strong>{selected.client}</strong>.</>}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
