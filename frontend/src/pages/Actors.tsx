import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { ThreatActor } from '../types'

export function Actors() {
  const [selected, setSelected] = useState<ThreatActor | null>(null)

  const { data = [], isLoading } = useQuery({
    queryKey: ['actors'],
    queryFn: () => api.actors.list(),
    staleTime: 5 * 60_000,
  })

  const fmt = (d: string | null) => d ? new Date(d).toLocaleDateString('it-IT') : '—'

  return (
    <div data-testid="actors-page" style={{ display: 'flex', gap: 14, height: 'calc(100vh - 100px)', overflow: 'hidden' }}>
      <div style={{ flex: selected ? '0 0 340px' : '1', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <h1 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)' }}>Threat Actors</h1>
          <span style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', color: 'var(--text3)' }}>{data.length} gruppi</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8, marginBottom: 8 }}>
          {[
            { label: 'Gruppi', val: data.length, color: 'var(--accent)' },
            { label: 'Vittime', val: data.reduce((s, a) => s + a.victim_count, 0), color: 'var(--high)' },
            { label: 'Settori', val: new Set(data.flatMap(a => a.sectors ?? [])).size, color: 'var(--medium)' },
          ].map(k => (
            <div key={k.label} className="cti-card" style={{ padding: 12 }}>
              <div style={{ fontFamily: 'var(--mono)', fontSize: '1.6rem', fontWeight: 600, color: k.color, lineHeight: 1, marginBottom: 2 }}>{k.val}</div>
              <div style={{ fontSize: '.67rem', color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.05em' }}>{k.label}</div>
            </div>
          ))}
        </div>

        {isLoading && <p style={{ color: 'var(--text3)', fontSize: '.82rem' }}>Caricamento…</p>}
        {!isLoading && data.length === 0 && (
          <p style={{ color: 'var(--text3)', fontSize: '.82rem' }}>Nessun gruppo rilevato — avvia il collector ransomware_live.</p>
        )}

        {data.map(a => (
          <div key={a.name} className="cti-card"
            onClick={() => setSelected(selected?.name === a.name ? null : a)}
            style={{ padding: '11px 14px', borderLeft: '2px solid var(--high)', cursor: 'pointer',
                     borderColor: selected?.name === a.name ? 'var(--accent)' : undefined }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
              <span style={{ fontWeight: 600, color: 'var(--text)', fontSize: '.86rem', flex: 1 }}>{a.name}</span>
              <span style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', color: 'var(--high)', background: 'var(--bg4)', padding: '1px 6px', borderRadius: 3 }}>
                {a.victim_count} vittime
              </span>
            </div>
            <div style={{ fontSize: '.71rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>
              {fmt(a.first_seen)} → {fmt(a.last_seen)}
            </div>
            {(a.sectors ?? []).length > 0 && (
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 5 }}>
                {(a.sectors ?? []).slice(0, 4).map(s => (
                  <span key={s} style={{ fontSize: '.63rem', background: 'var(--bg4)', color: 'var(--text3)', padding: '1px 5px', borderRadius: 3 }}>{s}</span>
                ))}
                {(a.sectors ?? []).length > 4 && (
                  <span style={{ fontSize: '.63rem', color: 'var(--text4)' }}>+{(a.sectors ?? []).length - 4}</span>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {selected && (
        <div style={{ flex: 1, overflowY: 'auto', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <div>
              <span className="badge badge-high">Ransomware</span>
              <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text)', margin: '6px 0 2px' }}>{selected.name}</h2>
            </div>
            <button onClick={() => setSelected(null)} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', fontSize: '1rem' }}>✕</button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {[
              { l: 'Vittime totali', v: selected.victim_count },
              { l: 'Prima attività', v: fmt(selected.first_seen) },
              { l: 'Ultima attività', v: fmt(selected.last_seen) },
              { l: 'Settori colpiti', v: (selected.sectors ?? []).length },
            ].map(r => (
              <div key={r.l} style={{ background: 'var(--bg3)', borderRadius: 'var(--r-sm)', padding: '8px 10px' }}>
                <div style={{ fontSize: '.63rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 3 }}>{r.l}</div>
                <div style={{ fontSize: '.82rem', color: 'var(--text)', fontWeight: 500 }}>{r.v}</div>
              </div>
            ))}
          </div>

          {(selected.sectors ?? []).length > 0 && (
            <div>
              <div style={{ fontSize: '.63rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 6 }}>Settori target</div>
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                {(selected.sectors ?? []).map(s => (
                  <span key={s} style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', padding: '2px 8px', borderRadius: 'var(--r-xs)', background: 'var(--bg4)', border: '1px solid var(--border2)', color: 'var(--text3)' }}>{s}</span>
                ))}
              </div>
            </div>
          )}

          <div style={{ background: 'var(--bg3)', borderRadius: 'var(--r-sm)', padding: '10px 12px' }}>
            <p style={{ fontSize: '.81rem', color: 'var(--text2)', lineHeight: 1.7, margin: 0 }}>
              <strong style={{ color: 'var(--text)' }}>{selected.name}</strong> ha colpito {selected.victim_count} organizzazioni
              {selected.first_seen ? ` a partire da ${fmt(selected.first_seen)}` : ''}.
              Fonte: <code style={{ fontFamily: 'var(--mono)', fontSize: '.76rem', color: 'var(--accent)' }}>ransomware.live</code>.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
