import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { Card } from '../components/Card'
import { LevelBadge } from '../components/LevelBadge'

function fmt(iso: string) {
  return new Date(iso).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' })
}

export function Alerts() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['alerts'],
    queryFn: api.alerts.list,
    refetchInterval: 30_000,
  })

  return (
    <div data-testid="alerts-page">
      <h1 style={{ marginBottom: 20, fontSize: '1.3rem', fontWeight: 700, color: 'var(--text)' }}>Alert</h1>
      <Card title={`Alert (${data?.length ?? '…'})`} data-testid="card-alerts">
        {isLoading && <p style={{ color: 'var(--text3)', fontSize: '.82rem' }}>Caricamento…</p>}
        {error && <p style={{ color: 'var(--critical)', fontSize: '.82rem' }}>Errore nel caricamento.</p>}
        {data && data.length === 0 && (
          <p style={{ color: 'var(--text3)', fontSize: '.82rem' }}>Nessun alert.</p>
        )}
        {data && data.length > 0 && (
          <ul>
            {data.map(a => (
              <li key={a.id} className="cti-row">
                <div style={{ flex: 1 }}>
                  <span style={{ fontWeight: 500, color: 'var(--text)', fontFamily: 'var(--mono)', fontSize: '.79rem' }}>
                    {a.entity_type}
                  </span>
                  {a.level_from && (
                    <span style={{ marginLeft: 8, fontSize: '.72rem', color: 'var(--text3)' }}>
                      {a.level_from} → {a.level_to}
                    </span>
                  )}
                </div>
                <span style={{ fontFamily: 'var(--mono)', fontSize: '.75rem', color: 'var(--text3)' }}>
                  {fmt(a.created_at)}
                </span>
                <LevelBadge level={a.level_to} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
