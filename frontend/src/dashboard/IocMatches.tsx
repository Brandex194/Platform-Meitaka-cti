import type { IocMatch } from '../types'
import { Card } from '../components/Card'
import { LevelBadge } from '../components/LevelBadge'

export function IocMatches({ data }: { data: IocMatch[] }) {
  return (
    <Card title="Correlazioni IOC" data-testid="card-ioc-matches">
      {data.length === 0 ? (
        <p style={{ fontSize: '.81rem', color: 'var(--text3)' }}>Nessun match IOC recente</p>
      ) : (
        <ul>
          {data.map(m => (
            <li key={m.id} className="cti-row">
              <div style={{ flex: 1 }}>
                <span style={{ fontWeight: 500, color: 'var(--text)' }}>{m.asset_name}</span>
                {m.sources.slice(0, 2).map((s, i) => (
                  <span key={i} style={{ marginLeft: 8, fontSize: '.72rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>
                    {s.type}
                    {s.url && (
                      <a href={s.url} target="_blank" rel="noopener noreferrer"
                        style={{ marginLeft: 4, color: 'var(--accent)', textDecoration: 'none' }}>↗</a>
                    )}
                  </span>
                ))}
              </div>
              <LevelBadge level={m.level} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
