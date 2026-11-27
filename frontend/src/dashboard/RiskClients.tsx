import type { RiskClient } from '../types'
import { Card } from '../components/Card'
import { LevelBadge } from '../components/LevelBadge'

export function RiskClients({ data }: { data: RiskClient[] }) {
  return (
    <Card title="Clienti a rischio" data-testid="card-risk-clients">
      {data.length === 0 ? (
        <p className="text-sm text-slate-400">Nessun asset a rischio</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {data.map(a => (
            <li key={a.id} className="flex items-center justify-between py-2.5 text-sm">
              <div className="flex items-center gap-2">
                <span className="font-medium text-slate-800">{a.name}</span>
                {a.reachability && (
                  <span className="text-xs text-slate-400">{a.reachability}</span>
                )}
              </div>
              <div className="flex items-center gap-3">
                {a.score != null && (
                  <span className="text-xs text-slate-500">
                    {(a.score * 100).toFixed(0)}
                    <span className="text-slate-400">/100</span>
                  </span>
                )}
                <LevelBadge level={a.level} />
                <a
                  href={`/api/v1/assets/${a.id}/score`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-brand-600 hover:underline"
                >
                  Dettaglio
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
