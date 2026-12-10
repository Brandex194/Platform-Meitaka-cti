import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { Card } from '../components/Card'

export function Tenants() {
  const qc = useQueryClient()
  const [name, setName] = useState('')
  const [sector, setSector] = useState('')
  const [err, setErr] = useState('')

  const { data, isLoading } = useQuery({ queryKey: ['tenants'], queryFn: api.tenants.list })

  const create = useMutation({
    mutationFn: () => api.tenants.create({ name, sector: sector || undefined }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tenants'] }); setName(''); setSector(''); setErr('') },
    onError: (e: Error) => setErr(e.message),
  })

  const inputStyle = {
    background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 'var(--r-xs)',
    color: 'var(--text)', padding: '5px 10px', fontSize: '.8rem', outline: 'none',
  }
  const btnStyle = {
    background: 'var(--accent2)', color: '#fff', border: 'none', borderRadius: 'var(--r-xs)',
    padding: '5px 14px', fontSize: '.8rem', cursor: 'pointer',
  }

  return (
    <div data-testid="tenants-page">
      <h1 style={{ marginBottom: 16, fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)' }}>Tenant</h1>

      <Card title="Crea tenant" data-testid="card-create-tenant">
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input style={inputStyle} placeholder="Nome *" value={name} onChange={e => setName(e.target.value)} />
          <input style={inputStyle} placeholder="Settore (es: finance)" value={sector} onChange={e => setSector(e.target.value)} />
          <button style={btnStyle} onClick={() => { setErr(''); create.mutate() }} disabled={!name || create.isPending}>
            {create.isPending ? 'Creazione…' : 'Crea'}
          </button>
          {err && <span style={{ color: 'var(--critical)', fontSize: '.79rem', alignSelf: 'center' }}>{err}</span>}
        </div>
      </Card>

      <div style={{ marginTop: 16 }}>
        <Card title={`Tenant (${data?.length ?? '…'})`} data-testid="card-tenants-list">
          {isLoading && <p style={{ color: 'var(--text3)', fontSize: '.82rem' }}>Caricamento…</p>}
          {data && data.length === 0 && <p style={{ color: 'var(--text3)', fontSize: '.82rem' }}>Nessun tenant.</p>}
          {data && data.length > 0 && (
            <ul>
              {data.map(t => (
                <li key={t.id} className="cti-row">
                  <div style={{ flex: 1 }}>
                    <span style={{ fontWeight: 500, color: 'var(--text)' }}>{t.name}</span>
                    {t.sector && <span style={{ marginLeft: 8, fontSize: '.72rem', color: 'var(--text3)' }}>{t.sector}</span>}
                  </div>
                  <span style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', color: 'var(--text4)' }}>
                    {t.id.slice(0, 8)}…
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
