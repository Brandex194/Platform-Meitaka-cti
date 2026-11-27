import type { IocMatch } from '../types'
import { Card } from '../components/Card'
import { LevelBadge } from '../components/LevelBadge'

export function IocMatches({ data }: { data: IocMatch[] }) {
  return (
    <Card title="Correlazioni IOC" data-testid="card-ioc-matches">
      {data.length === 0 ? (
        <p className="text-sm text-slate-400">Nessun match IOC recente</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {data.map(m => (
            <li key={m.id} className="flex items-center justify-between py-2.5 text-sm">
              <div>
                <span className="font-medium text-slate-800">{m.asset_name}</span>
                {m.sources.slice(0, 2).map((s, i) => (
                  <span key={i} className="ml-2 text-xs text-slate-500">
                    {s.type}
                    {s.url && (
                      <a
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-1 text-brand-600 hover:underline"
                      >
                        ↗
                      </a>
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
