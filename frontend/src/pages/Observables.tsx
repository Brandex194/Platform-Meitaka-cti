import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { IocMatch } from '../types'

type ObsType = 'ip' | 'domain' | 'hash' | 'url' | 'email' | 'file'

function typePill(t: string) {
  const map: Record<string, string> = { ip: 'obs-type-ip', domain: 'obs-type-domain', hash: 'obs-type-hash', url: 'obs-type-url', email: 'obs-type-email', file: 'obs-type-file', ioc: 'obs-type-domain' }
  return <span className={`obs-type-pill ${map[t] ?? 'obs-type-file'}`}>{t.toUpperCase()}</span>
}

export function Observables() {
  const { data: matches = [], isLoading } = useQuery<IocMatch[]>({
    queryKey: ['ioc-matches'],
    queryFn: () => api.dashboard.summary().then(d => d.ioc_matches),
    refetchInterval: 60_000,
  })

  return (
    <div data-testid="observables-page">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <h1 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)' }}>Observables</h1>
        <span style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', color: 'var(--text3)' }}>
          {matches.length} IOC matches
        </span>
      </div>

      {isLoading && <p style={{ color: 'var(--text3)', fontSize: '.82rem' }}>Caricamento…</p>}

      {matches.length === 0 && !isLoading && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '40px 0', gap: 10, color: 'var(--text3)' }}>
          <svg width="44" height="44" viewBox="0 0 16 16" fill="none" stroke="rgba(82,182,255,.2)" strokeWidth=".8">
            <circle cx="5" cy="8" r="2.5"/><circle cx="11" cy="8" r="2.5"/>
            <line x1="7.5" y1="8" x2="8.5" y2="8"/>
          </svg>
          <div style={{ fontSize: '.85rem' }}>Nessun observable disponibile</div>
          <div style={{ fontSize: '.75rem', color: 'var(--text4)' }}>Gli IOC vengono rilevati dal pipeline di arricchimento</div>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {matches.map((m: IocMatch) => (
          <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '8px 11px', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--r-sm)', cursor: 'pointer', transition: 'all var(--t-sm)' }}>
            {typePill(m.sources[0]?.type ?? 'ioc')}
            <span style={{ fontFamily: 'var(--mono)', fontSize: '.79rem', color: 'var(--accent)', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {m.sources[0]?.id ?? m.id}
            </span>
            <span style={{ fontSize: '.75rem', color: 'var(--text2)', flexShrink: 0 }}>{m.asset_name}</span>
            <span className={`badge badge-${m.level}`}>{m.level}</span>
            <span style={{ fontFamily: 'var(--mono)', fontSize: '.67rem', color: 'var(--text3)', flexShrink: 0 }}>
              {new Date(m.created_at).toLocaleDateString('it-IT')}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
