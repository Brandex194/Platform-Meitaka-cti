import type { Campaign } from '../types'
import { Card } from '../components/Card'
import { DemoBadge } from '../components/DemoBadge'

export function ActiveCampaigns({ data }: { data: Campaign[] }) {
  return (
    <Card title="Campagne attive" data-testid="card-campaigns">
      {data.length === 0 ? (
        <p className="text-sm text-slate-400">Nessuna campagna attiva</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {data.map((c, i) => (
            <li key={i} className="flex items-center justify-between py-2.5 text-sm">
              <div className="flex items-center gap-2">
                <span className="font-medium text-slate-800">{c.family ?? '—'}</span>
                <DemoBadge origin={c.origin} />
              </div>
              <div className="flex items-center gap-4 text-slate-500">
                <span>
                  <strong className="text-slate-700">{c.observations}</strong> osservazioni
                </span>
                <a
                  href={`/api/v1/dashboard/summary`}
                  className="text-xs text-brand-600 hover:underline"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Fonte
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
