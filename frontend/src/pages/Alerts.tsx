import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { LevelBadge } from '../components/LevelBadge'
import type { Alert } from '../types'

function fmt(iso: string) {
  return new Date(iso).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' })
}

const LEVEL_ORDER: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 }

export function Alerts() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['alerts'],
    queryFn: api.alerts.list,
    refetchInterval: 30_000,
  })
  const [selected, setSelected] = useState<Alert | null>(null)

  const items: Alert[] = (data ?? []).sort((a, b) =>
    (LEVEL_ORDER[a.level_to] ?? 9) - (LEVEL_ORDER[b.level_to] ?? 9)
  )
  const critical = items.filter(a => a.level_to === 'critical').length
  const high = items.filter(a => a.level_to === 'high').length

  return (
    <div data-testid="alerts-page" style={{ display: 'flex', gap: 14, height: 'calc(100vh - 100px)', overflow: 'hidden' }}>
      <div style={{ flex: selected ? '0 0 340px' : '1', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <h1 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)' }}>Alert</h1>
          <span style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', color: 'var(--text3)' }}>{items.length} alert</span>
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
        {!isLoading && items.length === 0 && <p style={{ color: 'var(--text3)', fontSize: '.82rem' }}>Nessun alert.</p>}

        {items.map(a => {
          const isSelected = selected?.id === a.id
          return (
            <div key={a.id} className="cti-card"
              onClick={() => setSelected(isSelected ? null : a)}
              style={{ padding: '11px 14px', borderLeft: `2px solid ${isSelected ? 'var(--accent)' : 'var(--medium)'}`, cursor: 'pointer' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <LevelBadge level={a.level_to} />
                <span style={{ fontWeight: 600, color: 'var(--text)', fontSize: '.86rem', flex: 1, fontFamily: 'var(--mono)' }}>{a.entity_type}</span>
                <span style={{ fontFamily: 'var(--mono)', fontSize: '.68rem', color: 'var(--text3)' }}>{fmt(a.created_at)}</span>
              </div>
              {a.level_from && (
                <div style={{ fontSize: '.71rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>
                  {a.level_from} → {a.level_to}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {selected && (
        <div style={{ flex: 1, overflowY: 'auto', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <div>
              <LevelBadge level={selected.level_to} />
              <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text)', margin: '6px 0 2px', fontFamily: 'var(--mono)' }}>{selected.entity_type}</h2>
              <span style={{ fontSize: '.72rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>Level Change Alert</span>
            </div>
            <button onClick={() => setSelected(null)} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', fontSize: '1rem' }}>✕</button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {[
              { l: 'Livello precedente', v: selected.level_from ?? '—' },
              { l: 'Livello attuale', v: selected.level_to },
              { l: 'Entità', v: selected.entity_id?.slice(0, 12) ?? '—' },
              { l: 'Data', v: fmt(selected.created_at) },
            ].map(r => (
              <div key={r.l} style={{ background: 'var(--bg3)', borderRadius: 'var(--r-sm)', padding: '8px 10px' }}>
                <div style={{ fontSize: '.63rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 3 }}>{r.l}</div>
                <div style={{ fontSize: '.82rem', color: 'var(--text)', fontWeight: 500 }}>{r.v}</div>
              </div>
            ))}
          </div>

          {selected.level_from && (
            <div style={{ background: 'var(--bg3)', borderRadius: 'var(--r-sm)', padding: '10px 14px', borderLeft: '3px solid var(--high)' }}>
              <div style={{ fontSize: '.79rem', color: 'var(--text2)' }}>
                Il livello di rischio è cambiato da <strong>{selected.level_from}</strong> a <strong>{selected.level_to}</strong>.
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
