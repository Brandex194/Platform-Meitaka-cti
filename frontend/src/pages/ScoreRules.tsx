import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { Card } from '../components/Card'

export function ScoreRules() {
  const qc = useQueryClient()
  const [reason, setReason] = useState('')
  const [editing, setEditing] = useState<Record<string, string>>({})
  const [err, setErr] = useState('')

  const { data, isLoading } = useQuery({ queryKey: ['score-rules-active'], queryFn: api.scoreRules.active })

  const save = useMutation({
    mutationFn: () => {
      const params = Object.fromEntries(
        Object.entries(editing).map(([k, v]) => [k, parseFloat(v)])
      )
      return api.scoreRules.update({ ...(data?.params ?? {}), ...params }, reason)
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['score-rules-active'] }); setEditing({}); setReason(''); setErr('') },
    onError: (e: Error) => setErr(e.message),
  })

  const inputStyle = {
    background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 'var(--r-xs)',
    color: 'var(--text)', padding: '4px 8px', fontSize: '.8rem', outline: 'none', width: 80,
  }
  const btnStyle = {
    background: 'var(--accent2)', color: '#fff', border: 'none', borderRadius: 'var(--r-xs)',
    padding: '5px 14px', fontSize: '.8rem', cursor: 'pointer',
  }

  return (
    <div data-testid="score-rules-page">
      <h1 style={{ marginBottom: 20, fontSize: '1.3rem', fontWeight: 700, color: 'var(--text)' }}>Regole di scoring</h1>
      <Card title="Parametri attivi" data-testid="card-score-rules">
        {isLoading && <p style={{ color: 'var(--text3)', fontSize: '.82rem' }}>Caricamento…</p>}
        {data && (
          <>
            <p style={{ color: 'var(--text3)', fontSize: '.78rem', marginBottom: 12 }}>
              Versione {data.id} · modificato da {data.changed_by} · {data.reason}
            </p>
            <ul>
              {Object.entries(data.params).map(([k, v]) => (
                <li key={k} className="cti-row">
                  <span style={{ flex: 1, fontFamily: 'var(--mono)', fontSize: '.79rem', color: 'var(--text2)' }}>{k}</span>
                  <input
                    style={inputStyle}
                    defaultValue={v}
                    onChange={e => setEditing(prev => ({ ...prev, [k]: e.target.value }))}
                  />
                </li>
              ))}
            </ul>
            <div style={{ marginTop: 14, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <input
                style={{ ...inputStyle, width: 220 }}
                placeholder="Motivo della modifica *"
                value={reason}
                onChange={e => setReason(e.target.value)}
              />
              <button
                style={btnStyle}
                onClick={() => { setErr(''); save.mutate() }}
                disabled={Object.keys(editing).length === 0 || !reason || save.isPending}
              >
                {save.isPending ? 'Salvataggio…' : 'Salva'}
              </button>
              {err && <span style={{ color: 'var(--critical)', fontSize: '.79rem', alignSelf: 'center' }}>{err}</span>}
            </div>
          </>
        )}
      </Card>
    </div>
  )
}
