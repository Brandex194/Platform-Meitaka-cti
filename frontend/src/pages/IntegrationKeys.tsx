/**
 * Write-only key management for collectors (super_admin) and integrations (tenant_admin).
 *
 * Keys are write-only: the existing value is never shown — only last4 is returned by the API.
 * This matches the security constraint: "nessuna chiave nelle risposte API".
 */
import { useState } from 'react'
import { api } from '../lib/api'
import { Card } from '../components/Card'
import { getRoles } from '../lib/keycloak'

interface KeySchema {
  collector: string
  key_name: string
  description: string
  required: boolean
}

const COLLECTOR_SCHEMAS: KeySchema[] = [
  { collector: 'nvd', key_name: 'api_key', description: 'NVD API Key (facoltativo, aumenta i rate limit)', required: false },
  { collector: 'urlhaus', key_name: 'api_key', description: 'URLhaus API Key', required: false },
  { collector: 'threatfox', key_name: 'api_key', description: 'ThreatFox API Key', required: false },
  { collector: 'hibp', key_name: 'api_key', description: 'Have I Been Pwned API Key', required: true },
  { collector: 'virustotal', key_name: 'api_key', description: 'VirusTotal API Key (tenant)', required: false },
  { collector: 'misp', key_name: 'api_key', description: 'MISP Auth Key', required: false },
  { collector: 'misp', key_name: 'url', description: 'MISP Instance URL (es: http://misp:80)', required: false },
]

function KeyRow({ schema }: { schema: KeySchema }) {
  const [value, setValue] = useState('')
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  async function save() {
    if (!value) return
    setError('')
    try {
      await api.collectors?.setKey(schema.collector, schema.key_name, value)
      setSaved(true)
      setValue('')
    } catch (e) {
      setError(String(e))
    }
  }

  const inp = { background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 'var(--r-xs)', color: 'var(--text)', padding: '4px 8px', fontSize: '.78rem', outline: 'none', width: 200 }
  return (
    <tr style={{ borderBottom: '1px solid var(--border)' }}>
      <td style={{ padding: '8px 14px 8px 0', fontFamily: 'var(--mono)', fontSize: '.75rem', color: 'var(--accent)' }}>{schema.collector}/{schema.key_name}</td>
      <td style={{ padding: '8px 14px 8px 0', fontSize: '.75rem', color: 'var(--text3)' }}>{schema.description}</td>
      <td style={{ padding: '8px 0' }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input type="password" placeholder="Nuova chiave" value={value} onChange={e => { setValue(e.target.value); setSaved(false) }} style={inp} data-testid={`key-input-${schema.collector}-${schema.key_name}`} autoComplete="new-password" />
          <button onClick={save} disabled={!value} style={{ background: 'var(--accent2)', color: '#fff', border: 'none', borderRadius: 'var(--r-xs)', padding: '4px 12px', fontSize: '.75rem', cursor: 'pointer', opacity: !value ? .5 : 1 }} data-testid={`key-save-${schema.collector}-${schema.key_name}`}>
            Salva
          </button>
          {saved && <span style={{ color: 'var(--ok)', fontSize: '.72rem' }}>✓ Salvata</span>}
          {error && <span style={{ color: 'var(--critical)', fontSize: '.72rem' }}>{error}</span>}
        </div>
      </td>
    </tr>
  )
}

export function IntegrationKeys() {
  const roles = getRoles()
  const isSuperAdmin = roles.includes('super_admin')
  const isTenantAdmin = roles.includes('tenant_admin')

  if (!isSuperAdmin && !isTenantAdmin) {
    return <p className="p-6 text-red-600">Accesso negato.</p>
  }

  // Super admin sees all; tenant_admin sees only integration keys (not global collectors)
  const schemas = isSuperAdmin
    ? COLLECTOR_SCHEMAS
    : COLLECTOR_SCHEMAS.filter(s => ['virustotal', 'misp'].includes(s.collector))

  return (
    <div data-testid="integration-keys-page">
      <h1 style={{ marginBottom: 16, fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)' }}>Gestione chiavi</h1>
      <Card title="Chiavi collector e integrazioni">
        <p style={{ fontSize: '.75rem', color: 'var(--text3)', paddingBottom: 10 }}>
          Le chiavi sono in sola scrittura — il valore non viene mai restituito dall'API.
        </p>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ fontSize: '.68rem', color: 'var(--text4)', textTransform: 'uppercase', letterSpacing: '.08em', borderBottom: '1px solid var(--border)' }}>
              <th style={{ textAlign: 'left', paddingBottom: 6 }}>Collector/chiave</th>
              <th style={{ textAlign: 'left', paddingBottom: 6 }}>Descrizione</th>
              <th style={{ textAlign: 'left', paddingBottom: 6 }}>Valore</th>
            </tr>
          </thead>
          <tbody>
            {schemas.map(s => (
              <KeyRow key={`${s.collector}-${s.key_name}`} schema={s} />
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  )
}
