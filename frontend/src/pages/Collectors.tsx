import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'

function StatusDot({ mode }: { mode: string }) {
  const color = mode === 'live' ? 'var(--low)' : mode === 'fixture' ? 'var(--medium)' : 'var(--text4)'
  return <span style={{ display: 'inline-block', width: 7, height: 7, borderRadius: '50%', background: color, marginRight: 6, flexShrink: 0 }} />
}

export function Collectors() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['collectors'],
    queryFn: api.collectors.list,
    refetchInterval: 60_000,
  })

  return (
    <div data-testid="collectors-page" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
        <h1 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)' }}>Collector</h1>
        <span style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', color: 'var(--text3)' }}>{data?.length ?? '…'} collector</span>
      </div>

      <div className="cti-card">
        <div className="cti-card-body">
          {isLoading && <p style={{ color: 'var(--text3)', fontSize: '.82rem', fontFamily: 'var(--mono)' }}>Caricamento…</p>}
          {error   && <p style={{ color: 'var(--critical)', fontSize: '.82rem' }}>Errore nel caricamento.</p>}
          {data && data.length === 0 && <p style={{ color: 'var(--text3)', fontSize: '.82rem' }}>Nessun collector registrato.</p>}
          {data && data.map(c => (
            <div key={c.name} className="cti-row">
              <StatusDot mode={c.mode} />
              <div style={{ flex: 1 }}>
                <span style={{ fontWeight: 500, color: 'var(--text)', fontFamily: 'var(--mono)', fontSize: '.79rem' }}>{c.name}</span>
                {c.missing_keys.length > 0 && (
                  <span style={{ marginLeft: 8, fontSize: '.71rem', color: 'var(--medium)' }}>
                    Chiavi mancanti: {c.missing_keys.join(', ')}
                  </span>
                )}
              </div>
              <span style={{ fontSize: '.69rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>{c.mode}</span>
              <span style={{
                fontSize: '.7rem', padding: '1px 7px', borderRadius: 'var(--r-sm)',
                background: c.enabled ? 'rgba(34,197,94,.1)' : 'var(--bg4)',
                color: c.enabled ? 'var(--ok)' : 'var(--text4)',
                border: `1px solid ${c.enabled ? 'rgba(34,197,94,.2)' : 'var(--border)'}`,
              }}>
                {c.enabled ? 'live' : c.mode === 'fixture' ? 'fixture' : 'disattivo'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
