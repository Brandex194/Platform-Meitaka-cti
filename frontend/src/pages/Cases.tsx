import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { LevelBadge } from '../components/LevelBadge'
import type { Case, Level, SlaState } from '../types'

const SLA_STYLES: Record<SlaState, { bg: string; color: string }> = {
  ok:            { bg: 'rgba(34,197,94,.1)',  color: 'var(--low)' },
  expiring_soon: { bg: 'rgba(234,179,8,.1)',  color: 'var(--medium)' },
  breach:        { bg: 'rgba(244,63,94,.1)',  color: 'var(--critical)' },
}
const SLA_LABELS: Record<SlaState, string> = { ok: 'OK', expiring_soon: 'In scadenza', breach: 'Violato' }

function SlaBadge({ state }: { state: SlaState }) {
  const s = SLA_STYLES[state]
  return <span style={{ background: s.bg, color: s.color, fontSize: '.68rem', padding: '2px 7px', borderRadius: 'var(--r-sm)', fontFamily: 'var(--mono)' }}>SLA {SLA_LABELS[state]}</span>
}

const STATUS_FILTERS = ['all', 'open', 'in_progress', 'resolved', 'closed'] as const
const STATUS_LABELS: Record<string, string> = { all: 'Tutti', open: 'Aperto', in_progress: 'In Analisi', resolved: 'Risolto', closed: 'Chiuso' }

const LEVEL_COLOR: Record<string, string> = { critical: 'var(--critical)', high: 'var(--high)', medium: 'var(--medium)', low: 'var(--low)' }

export function Cases() {
  const qc = useQueryClient()
  const [filter, setFilter] = useState<string>('all')
  const [selected, setSelected] = useState<Case | null>(null)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({ title: '', level: 'medium' as Level, description: '' })
  const [note, setNote] = useState('')

  const { data: cases = [], isError } = useQuery({
    queryKey: ['cases', filter],
    queryFn: () => api.cases.list(filter === 'all' ? undefined : filter),
    refetchInterval: 60_000,
  })

  const createMutation = useMutation({
    mutationFn: () => api.cases.create(form),
    onSuccess: (c) => {
      qc.invalidateQueries({ queryKey: ['cases'] })
      setCreating(false)
      setForm({ title: '', level: 'medium', description: '' })
      setSelected(c)
    },
  })

  const statusMutation = useMutation({
    mutationFn: (status: string) => api.cases.update(selected!.id, { status: status as Case['status'] }),
    onSuccess: (c) => { qc.invalidateQueries({ queryKey: ['cases'] }); setSelected(c) },
  })

  const noteMutation = useMutation({
    mutationFn: () => api.cases.addNote(selected!.id, note),
    onSuccess: () => { setNote(''); qc.invalidateQueries({ queryKey: ['cases'] }) },
  })

  const inp = { background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 'var(--r-xs)', color: 'var(--text)', padding: '5px 10px', fontSize: '.8rem', outline: 'none' }
  const btn = { background: 'var(--accent2)', color: '#fff', border: 'none', borderRadius: 'var(--r-xs)', padding: '5px 14px', fontSize: '.8rem', cursor: 'pointer' }

  if (isError) {
    return <p style={{ color: 'var(--critical)', padding: 24 }}>Errore nel caricamento dei case.</p>
  }

  return (
    <div data-testid="cases-page" style={{ display: 'flex', height: 'calc(100vh - 100px)', overflow: 'hidden', gap: 0 }}>

      {/* LEFT: Case list */}
      <div style={{ width: 300, flexShrink: 0, borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column', background: 'var(--bg2)', overflow: 'hidden' }}>
        {/* Header */}
        <div style={{ padding: '10px 11px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
          <span style={{ flex: 1, fontWeight: 600, color: 'var(--text)', fontSize: '.84rem' }}>Cases</span>
          <button onClick={() => { setCreating(c => !c); setSelected(null) }} style={{ ...btn, padding: '3px 10px', fontSize: '.75rem' }}>+ Nuovo</button>
        </div>

        {/* Filters */}
        <div style={{ padding: '7px 8px', borderBottom: '1px solid var(--border)', display: 'flex', gap: 3, flexWrap: 'wrap', flexShrink: 0 }}>
          {STATUS_FILTERS.map(f => (
            <button key={f} onClick={() => setFilter(f)} style={{ background: filter === f ? 'var(--accent-dim)' : 'var(--bg3)', border: `1px solid ${filter === f ? 'rgba(82,182,255,.28)' : 'var(--border2)'}`, borderRadius: 'var(--r-xs)', padding: '2px 7px', fontSize: '.7rem', color: filter === f ? 'var(--accent)' : 'var(--text3)', cursor: 'pointer' }}>
              {STATUS_LABELS[f]}
            </button>
          ))}
        </div>

        {/* Case list */}
        <div style={{ flex: 1, overflowY: 'auto', padding: 7 }}>
          {creating && (
            <div style={{ background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 'var(--r-sm)', padding: '10px 11px', marginBottom: 8 }}>
              <div style={{ fontSize: '.72rem', fontWeight: 600, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 7 }}>Nuovo case</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <input style={{ ...inp, width: '100%' }} placeholder="Titolo *" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} data-testid="case-title-input" />
                <select style={inp} value={form.level} onChange={e => setForm(f => ({ ...f, level: e.target.value as Level }))}>
                  {(['critical', 'high', 'medium', 'low'] as Level[]).map(l => <option key={l} value={l}>{l}</option>)}
                </select>
                <textarea style={{ ...inp, width: '100%', resize: 'vertical' }} placeholder="Descrizione" rows={2} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
                <div style={{ display: 'flex', gap: 5 }}>
                  <button onClick={() => createMutation.mutate()} disabled={!form.title || createMutation.isPending} style={{ ...btn, opacity: !form.title ? .5 : 1, flex: 1, justifyContent: 'center' }} data-testid="submit-case-btn">Crea</button>
                  <button onClick={() => setCreating(false)} style={{ background: 'none', border: '1px solid var(--border2)', borderRadius: 'var(--r-xs)', padding: '5px 10px', fontSize: '.75rem', cursor: 'pointer', color: 'var(--text3)' }}>Annulla</button>
                </div>
              </div>
            </div>
          )}

          {cases.length === 0 && !creating && (
            <p style={{ color: 'var(--text3)', fontSize: '.8rem', padding: '8px 4px' }} data-testid="cases-empty">Nessun case.</p>
          )}

          {cases.map((c: Case) => (
            <div key={c.id} onClick={() => { setSelected(c); setCreating(false) }}
              style={{ padding: '9px 10px', borderRadius: 'var(--r-sm)', marginBottom: 4, cursor: 'pointer', border: `1px solid ${selected?.id === c.id ? 'rgba(82,182,255,.25)' : 'transparent'}`, background: selected?.id === c.id ? 'var(--accent-dim)' : 'transparent', borderLeft: `2px solid ${c.level ? LEVEL_COLOR[c.level] : 'transparent'}` }}
              data-testid="case-link">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                {c.level && <LevelBadge level={c.level} />}
                <SlaBadge state={c.sla_state} />
              </div>
              <div style={{ fontWeight: 500, color: 'var(--text)', fontSize: '.82rem', marginBottom: 2, lineHeight: 1.3 }}>{c.title}</div>
              <div style={{ fontSize: '.69rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>{c.status} · {new Date(c.created_at).toLocaleDateString('it-IT')}</div>
            </div>
          ))}
        </div>
      </div>

      {/* RIGHT: Investigation workspace */}
      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        {!selected ? (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, color: 'var(--text3)' }}>
            <svg width="48" height="48" viewBox="0 0 16 16" fill="none" stroke="rgba(82,182,255,.2)" strokeWidth=".8">
              <rect x="2" y="2" width="12" height="13" rx="1"/><line x1="5" y1="6" x2="11" y2="6"/><line x1="5" y1="9" x2="9" y2="9"/><line x1="5" y1="12" x2="7" y2="12"/>
            </svg>
            <div style={{ fontSize: '.85rem', fontWeight: 500 }}>Seleziona un caso per investigare</div>
            <div style={{ fontSize: '.75rem', color: 'var(--text4)' }}>o crea un nuovo caso con "+ Nuovo"</div>
          </div>
        ) : (
          <>
            {/* Case header */}
            <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', background: 'var(--bg2)', flexShrink: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5, flexWrap: 'wrap' }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: selected.level ? LEVEL_COLOR[selected.level] : 'var(--text4)', flexShrink: 0 }} />
                <span style={{ fontSize: '.92rem', fontWeight: 700, color: 'var(--text)', flex: 1 }}>{selected.title}</span>
                {selected.level && <LevelBadge level={selected.level} />}
                <span style={{ fontSize: '.68rem', fontFamily: 'var(--mono)', padding: '2px 7px', borderRadius: 3, background: 'var(--bg4)', color: 'var(--text3)' }}>{selected.status}</span>
                <SlaBadge state={selected.sla_state} />
              </div>
              <div style={{ fontSize: '.71rem', color: 'var(--text4)', fontFamily: 'var(--mono)', marginBottom: 8 }}>
                ID: {selected.id.slice(0, 8)} · Creato: {new Date(selected.created_at).toLocaleString('it-IT')}
              </div>
              {/* Status actions */}
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                {(['open','in_progress','resolved','closed'] as Case['status'][]).filter(s => s !== selected.status).map(s => (
                  <button key={s} onClick={() => statusMutation.mutate(s)} disabled={statusMutation.isPending}
                    style={{ background: 'none', border: '1px solid var(--border2)', borderRadius: 'var(--r-xs)', padding: '3px 10px', fontSize: '.72rem', color: 'var(--text2)', cursor: 'pointer' }}>
                    → {STATUS_LABELS[s]}
                  </button>
                ))}
              </div>
            </div>

            {/* Workspace tabs */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '14px 18px' }}>
              {selected.description && (
                <div style={{ background: 'var(--bg3)', border: '1px solid var(--border2)', borderLeft: '3px solid var(--accent)', borderRadius: 'var(--r-sm)', padding: '10px 13px', fontSize: '.82rem', color: 'var(--text2)', lineHeight: 1.65, marginBottom: 14 }}>
                  {selected.description}
                </div>
              )}

              {/* Note */}
              <div className="cti-card" style={{ marginBottom: 12 }}>
                <div className="cti-card-header"><h2 className="cti-card-title">Aggiungi nota</h2></div>
                <div className="cti-card-body">
                  <textarea
                    value={note}
                    onChange={e => setNote(e.target.value)}
                    placeholder="Scrivi una nota investigativa… (Markdown supportato)"
                    rows={3}
                    style={{ ...inp, width: '100%', resize: 'vertical', fontFamily: 'var(--mono)', fontSize: '.79rem' }}
                  />
                  <button onClick={() => noteMutation.mutate()} disabled={!note.trim() || noteMutation.isPending}
                    style={{ ...btn, marginTop: 8, opacity: !note.trim() ? .5 : 1 }}>
                    {noteMutation.isPending ? 'Salvataggio…' : 'Aggiungi nota'}
                  </button>
                </div>
              </div>

              {/* Timeline/metadata */}
              <div className="cti-card">
                <div className="cti-card-header"><h2 className="cti-card-title">Timeline</h2></div>
                <div className="cti-card-body">
                  <div style={{ position: 'relative', paddingLeft: 20 }}>
                    <div style={{ position: 'absolute', left: 6, top: 0, bottom: 0, width: 1, background: 'var(--border2)' }} />
                    {[
                      { time: selected.created_at, text: 'Case creato', dot: 'var(--accent)' },
                      ...(selected.closed_at ? [{ time: selected.closed_at, text: 'Case chiuso', dot: 'var(--low)' }] : []),
                    ].map((e, i) => (
                      <div key={i} style={{ position: 'relative', marginBottom: 10 }}>
                        <span style={{ position: 'absolute', left: -17, top: 5, width: 9, height: 9, borderRadius: '50%', border: `2px solid var(--bg2)`, background: e.dot, flexShrink: 0 }} />
                        <div style={{ fontSize: '.63rem', fontFamily: 'var(--mono)', color: 'var(--text4)', marginBottom: 1 }}>{new Date(e.time).toLocaleString('it-IT')}</div>
                        <div style={{ fontSize: '.79rem', color: 'var(--text2)', lineHeight: 1.6 }}>{e.text}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
