import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { Campaign } from '../types'

export function Campaigns() {
  const [selected, setSelected] = useState<Campaign | null>(null)
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: api.dashboard.summary,
    refetchInterval: 60_000,
  })

  const campaigns: Campaign[] = data?.active_campaigns ?? []

  return (
    <div data-testid="campaigns-page" style={{ display: 'flex', gap: 14, height: 'calc(100vh - 100px)', overflow: 'hidden' }}>
      <div style={{ flex: selected ? '0 0 340px' : '1', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <h1 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)' }}>Active Campaigns</h1>
          <span style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', color: 'var(--text3)' }}>⚑ Client-Relevant Only</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8, marginBottom: 8 }}>
          {[
            { label: 'Campagne', val: campaigns.length, color: 'var(--accent)' },
            { label: 'Osservazioni', val: campaigns.reduce((s, c) => s + c.observations, 0), color: 'var(--high)' },
            { label: 'Origini', val: new Set(campaigns.map(c => c.origin)).size, color: 'var(--medium)' },
          ].map(k => (
            <div key={k.label} className="cti-card" style={{ padding: 12 }}>
              <div style={{ fontFamily: 'var(--mono)', fontSize: '1.6rem', fontWeight: 600, color: k.color, lineHeight: 1, marginBottom: 2 }}>{k.val}</div>
              <div style={{ fontSize: '.67rem', color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.05em' }}>{k.label}</div>
            </div>
          ))}
        </div>

        {isLoading && <p style={{ color: 'var(--text3)', fontSize: '.82rem' }}>Caricamento…</p>}
        {campaigns.length === 0 && !isLoading && (
          <p style={{ color: 'var(--text3)', fontSize: '.82rem' }}>Nessuna campagna attiva.</p>
        )}

        {campaigns.map((c, i) => (
          <div key={c.family ?? i} className="cti-card"
            onClick={() => setSelected(selected?.family === c.family ? null : c)}
            style={{ padding: '11px 14px', borderLeft: '2px solid var(--high)', cursor: 'pointer',
                     borderColor: selected?.family === c.family ? 'var(--accent)' : undefined }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
              <span style={{ fontWeight: 600, color: 'var(--text)', fontSize: '.86rem', flex: 1 }}>{c.family ?? 'Unknown Family'}</span>
              <span className="badge badge-high">{c.origin}</span>
              <span style={{ fontFamily: 'var(--mono)', fontSize: '.69rem', color: 'var(--text3)' }}>{c.observations} obs</span>
            </div>
            <div style={{ fontSize: '.71rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>
              Last seen: {new Date(c.last_seen).toLocaleString('it-IT')}
            </div>
          </div>
        ))}
      </div>

      {selected && (
        <div style={{ flex: 1, overflowY: 'auto', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <div>
              <span className="badge badge-high">{selected.origin}</span>
              <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text)', margin: '6px 0 2px' }}>{selected.family}</h2>
            </div>
            <button onClick={() => setSelected(null)} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', fontSize: '1rem' }}>✕</button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {[
              { l: 'Osservazioni (14gg)', v: selected.observations },
              { l: 'Feed origine', v: selected.origin },
              { l: 'Ultimo avvistamento', v: new Date(selected.last_seen).toLocaleString('it-IT') },
              { l: 'Stato', v: 'Attiva' },
            ].map(r => (
              <div key={r.l} style={{ background: 'var(--bg3)', borderRadius: 'var(--r-sm)', padding: '8px 10px' }}>
                <div style={{ fontSize: '.63rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 3 }}>{r.l}</div>
                <div style={{ fontSize: '.82rem', color: 'var(--text)', fontWeight: 500 }}>{r.v}</div>
              </div>
            ))}
          </div>

          <div style={{ background: 'var(--bg3)', borderRadius: 'var(--r-sm)', padding: '10px 12px' }}>
            <p style={{ fontSize: '.81rem', color: 'var(--text2)', lineHeight: 1.7, margin: 0 }}>
              Il gruppo <strong style={{ color: 'var(--text)' }}>{selected.family}</strong> è attivo con {selected.observations} osservazioni negli ultimi 14 giorni.
              Feed: <code style={{ fontFamily: 'var(--mono)', fontSize: '.76rem', color: 'var(--accent)' }}>{selected.origin}</code>.
              Verifica asset esposti su internet e controlla gli indicatori correlati nella sezione Observables.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
