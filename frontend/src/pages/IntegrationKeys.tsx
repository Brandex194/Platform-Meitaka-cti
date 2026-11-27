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

  return (
    <tr className="border-b border-slate-100">
      <td className="py-2 pr-4 text-sm font-mono text-slate-700">{schema.collector}/{schema.key_name}</td>
      <td className="py-2 pr-4 text-sm text-slate-500">{schema.description}</td>
      <td className="py-2">
        <div className="flex gap-2">
          <input
            type="password"
            placeholder="Nuova chiave (write-only)"
            value={value}
            onChange={e => { setValue(e.target.value); setSaved(false) }}
            className="border border-slate-200 rounded px-2 py-1 text-sm w-56"
            data-testid={`key-input-${schema.collector}-${schema.key_name}`}
            autoComplete="new-password"
          />
          <button
            onClick={save}
            disabled={!value}
            className="rounded bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-3 py-1 text-xs"
            data-testid={`key-save-${schema.collector}-${schema.key_name}`}
          >
            Salva
          </button>
          {saved && <span className="text-green-600 text-xs self-center">✓ Salvata</span>}
          {error && <span className="text-red-600 text-xs self-center">{error}</span>}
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
    <div className="p-6 max-w-4xl mx-auto" data-testid="integration-keys-page">
      <h1 className="text-xl font-bold text-slate-800 mb-6">Gestione chiavi</h1>
      <Card title="Chiavi collector e integrazioni">
        <p className="text-xs text-slate-500 px-2 pb-2">
          Le chiavi sono in sola scrittura — il valore non viene mai restituito dall'API.
        </p>
        <table className="w-full">
          <thead>
            <tr className="text-xs text-slate-400 uppercase border-b border-slate-100">
              <th className="text-left pb-2">Collector/chiave</th>
              <th className="text-left pb-2">Descrizione</th>
              <th className="text-left pb-2">Valore</th>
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
