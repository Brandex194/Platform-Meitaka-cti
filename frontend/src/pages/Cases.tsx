import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { LevelBadge } from '../components/LevelBadge'
import { Card } from '../components/Card'
import type { Case, Level, SlaState } from '../types'

function SlaBadge({ state }: { state: SlaState }) {
  const colors: Record<SlaState, string> = {
    ok: 'bg-green-100 text-green-700',
    expiring_soon: 'bg-amber-100 text-amber-700',
    breach: 'bg-red-100 text-red-700',
  }
  const labels: Record<SlaState, string> = {
    ok: 'OK',
    expiring_soon: 'In scadenza',
    breach: 'Violato',
  }
  return (
    <span className={`rounded px-2 py-0.5 text-xs font-semibold ${colors[state]}`} data-testid="sla-badge">
      SLA {labels[state]}
    </span>
  )
}

export function Cases() {
  const qc = useQueryClient()
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({ title: '', level: 'medium' as Level, description: '' })

  const { data: cases = [], isError } = useQuery({
    queryKey: ['cases'],
    queryFn: () => api.cases.list(),
    refetchInterval: 60_000,
  })

  const createMutation = useMutation({
    mutationFn: () => api.cases.create(form),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cases'] })
      setCreating(false)
      setForm({ title: '', level: 'medium', description: '' })
    },
  })

  if (isError) {
    return <p className="text-red-600 p-6" data-testid="cases-error">Errore nel caricamento dei case.</p>
  }

  return (
    <div className="p-6 max-w-5xl mx-auto" data-testid="cases-page">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold text-slate-800">Case Workspace</h1>
        <button
          onClick={() => setCreating(c => !c)}
          className="rounded bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-sm font-medium"
          data-testid="new-case-btn"
        >
          Nuovo case
        </button>
      </div>

      {creating && (
        <Card title="Crea case" className="mb-6">
          <div className="space-y-3 p-2">
            <input
              className="w-full border border-slate-200 rounded px-3 py-2 text-sm"
              placeholder="Titolo *"
              value={form.title}
              onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
              data-testid="case-title-input"
            />
            <select
              className="border border-slate-200 rounded px-3 py-2 text-sm"
              value={form.level}
              onChange={e => setForm(f => ({ ...f, level: e.target.value as Level }))}
            >
              {(['critical', 'high', 'medium', 'low'] as Level[]).map(l => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
            <textarea
              className="w-full border border-slate-200 rounded px-3 py-2 text-sm"
              placeholder="Descrizione (opzionale)"
              rows={2}
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
            />
            <button
              onClick={() => createMutation.mutate()}
              disabled={!form.title || createMutation.isPending}
              className="rounded bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-4 py-1.5 text-sm"
              data-testid="submit-case-btn"
            >
              Crea
            </button>
          </div>
        </Card>
      )}

      {cases.length === 0 ? (
        <p className="text-slate-400 text-sm" data-testid="cases-empty">Nessun case aperto.</p>
      ) : (
        <div className="space-y-2">
          {cases.map((c: Case) => (
            <div key={c.id} className="rounded border border-slate-200 bg-white p-4 flex items-center gap-4">
              {c.level && <LevelBadge level={c.level} />}
              <Link to={`/cases/${c.id}`} className="font-medium hover:text-blue-600 flex-1" data-testid="case-link">
                {c.title}
              </Link>
              <span className="text-xs text-slate-400">{c.status}</span>
              <SlaBadge state={c.sla_state} />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
