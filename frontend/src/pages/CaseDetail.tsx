import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { Card } from '../components/Card'
import { LevelBadge } from '../components/LevelBadge'
import { AttackGraph } from '../exposure/AttackGraph'

type Tab = 'overview' | 'graph' | 'report'

export function CaseDetail() {
  const { id = '' } = useParams<{ id: string }>()
  const [tab, setTab] = useState<Tab>('overview')

  const { data: c, isError } = useQuery({
    queryKey: ['case', id],
    queryFn: () => api.cases.get(id),
    enabled: !!id,
    refetchInterval: 30_000,
  })

  const { data: graph } = useQuery({
    queryKey: ['case-graph', id],
    queryFn: () => api.cases.graph(id),
    enabled: tab === 'graph' && !!id,
  })

  if (isError) return <p className="p-6 text-red-600">Errore nel caricamento del case.</p>
  if (!c) return <p className="p-6 text-slate-400">Caricamento…</p>

  const slaColors = { ok: 'text-green-600', expiring_soon: 'text-amber-600', breach: 'text-red-600' }

  return (
    <div className="p-6 max-w-5xl mx-auto" data-testid="case-detail">
      <div className="flex items-center gap-3 mb-4">
        {c.level && <LevelBadge level={c.level} />}
        <h1 className="text-xl font-bold text-slate-800">{c.title}</h1>
        <span className="text-sm text-slate-400">{c.status}</span>
        <span className={`text-sm font-semibold ml-auto ${slaColors[c.sla_state]}`}>
          SLA: {c.sla_state}
          {typeof c.hours_remaining === 'number' && (
            <span className="font-normal text-slate-500 ml-1">
              ({c.hours_remaining > 0
                ? `${c.hours_remaining.toFixed(1)}h rimanenti`
                : `${Math.abs(c.hours_remaining).toFixed(1)}h di ritardo`})
            </span>
          )}
        </span>
      </div>

      <div className="flex gap-2 border-b border-slate-200 mb-4">
        {(['overview', 'graph', 'report'] as Tab[]).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`pb-2 px-3 text-sm font-medium capitalize border-b-2 transition-colors ${
              tab === t ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
            data-testid={`tab-${t}`}
          >
            {t === 'overview' ? 'Panoramica' : t === 'graph' ? 'Grafo' : 'Report'}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-4">
          {c.description && (
            <Card title="Descrizione">
              <p className="text-sm text-slate-600 p-2">{c.description}</p>
            </Card>
          )}
          <Card title="SLA">
            <dl className="grid grid-cols-2 gap-2 p-2 text-sm">
              <dt className="text-slate-500">Deadline</dt>
              <dd>{c.deadline_at ? new Date(c.deadline_at).toLocaleString('it-IT') : '—'}</dd>
              <dt className="text-slate-500">Creato</dt>
              <dd>{new Date(c.created_at).toLocaleString('it-IT')}</dd>
            </dl>
          </Card>
        </div>
      )}

      {tab === 'graph' && (
        <Card title="Grafo degli attacchi">
          {graph ? (
            <AttackGraph graph={graph} />
          ) : (
            <p className="text-slate-400 text-sm p-4">Caricamento grafo…</p>
          )}
        </Card>
      )}

      {tab === 'report' && (
        <Card title="Esporta report">
          <div className="flex gap-3 p-4">
            <a href={`/api/v1/cases/${id}/report?fmt=html`} target="_blank" rel="noopener noreferrer"
               className="rounded border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50" data-testid="report-html">
              HTML
            </a>
            <a href={`/api/v1/cases/${id}/report?fmt=pdf`} target="_blank" rel="noopener noreferrer"
               className="rounded border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50" data-testid="report-pdf">
              PDF
            </a>
            <a href={`/api/v1/cases/${id}/stix`} target="_blank" rel="noopener noreferrer"
               className="rounded border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50" data-testid="report-stix">
              STIX 2.1
            </a>
          </div>
        </Card>
      )}
    </div>
  )
}
