import type { RiskClient } from '../types'
import { Card } from '../components/Card'
import { LevelBadge } from '../components/LevelBadge'

export function RiskClients({ data }: { data: RiskClient[] }) {
  return (
    <Card title="Clienti a rischio" data-testid="card-risk-clients">
      {data.length === 0 ? (
        <p style={{ fontSize: '.81rem', color: 'var(--text3)' }}>Nessun asset a rischio</p>
      ) : (
        <ul>
          {data.map(a => (
            <li key={a.id} className="cti-row">
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontWeight: 500, color: 'var(--text)' }}>{a.name}</span>
                {a.reachability && <span style={{ fontSize: '.72rem', color: 'var(--text3)' }}>{a.reachability}</span>}
              </div>
              {a.score != null && (
                <span style={{ fontFamily: 'var(--mono)', fontSize: '.75rem', color: 'var(--text3)' }}>
                  {(a.score * 100).toFixed(0)}<span style={{ color: 'var(--text4)' }}>/100</span>
                </span>
              )}
              <LevelBadge level={a.level} />
              <a href={`/api/v1/assets/${a.id}/score`} style={{ fontSize: '.72rem', color: 'var(--accent)', textDecoration: 'none' }} target="_blank" rel="noopener noreferrer">
                Dettaglio
              </a>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
