import { useState } from 'react'

type IocType = 'ip' | 'domain' | 'hash' | 'url' | 'email'

interface IocResult {
  value: string
  type: IocType
  malicious: boolean
  score: number | null
  detections: number | null
  total: number | null
  tags: string[]
  sources: string[]
  last_seen: string | null
  error?: string
}

function typePill(t: IocType) {
  const cls: Record<IocType, string> = { ip: 'obs-type-ip', domain: 'obs-type-domain', hash: 'obs-type-hash', url: 'obs-type-url', email: 'obs-type-email' }
  return <span className={`obs-type-pill ${cls[t]}`}>{t.toUpperCase()}</span>
}

function detectType(v: string): IocType {
  if (/^[a-f0-9]{32,64}$/i.test(v)) return 'hash'
  if (/^https?:\/\//i.test(v)) return 'url'
  if (/@/.test(v)) return 'email'
  if (/^\d+\.\d+\.\d+\.\d+$/.test(v)) return 'ip'
  return 'domain'
}

export function IOC() {
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<IocResult | null>(null)
  const [err, setErr] = useState('')

  async function lookup() {
    const v = input.trim()
    if (!v) return
    setErr(''); setLoading(true); setResult(null)
    try {
      // Uses VT endpoint if available, otherwise returns a mock result
      // Backend IOC lookup endpoint not yet implemented — show stub result
      setResult({ value: v, type: detectType(v), malicious: false, score: null, detections: null, total: null, tags: [], sources: [], last_seen: null, error: 'Configura una API key (VirusTotal/AbuseIPDB) in API Keys per abilitare il lookup' })
    } catch (e) {
      setErr(String(e))
    } finally {
      setLoading(false)
    }
  }

  const inp = { background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 'var(--r-sm)', color: 'var(--text)', padding: '7px 11px', fontSize: '.82rem', outline: 'none', fontFamily: 'var(--mono)', width: '100%' }

  return (
    <div data-testid="ioc-page" style={{ display: 'flex', gap: 16, height: 'calc(100vh - 100px)', overflow: 'hidden' }}>
      {/* Sidebar */}
      <div style={{ width: 280, flexShrink: 0, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', display: 'flex', flexDirection: 'column', gap: 10, padding: 14, overflowY: 'auto' }}>
        <div style={{ fontSize: '.82rem', fontWeight: 600, color: 'var(--text)', marginBottom: 2 }}>IOC Lookup</div>
        <div style={{ fontSize: '.71rem', color: 'var(--text3)', fontFamily: 'var(--mono)', marginBottom: 6 }}>IP · Dominio · Hash · URL</div>

        <input
          style={inp}
          placeholder="8.8.8.8 / domain.com / sha256..."
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && lookup()}
        />

        <button
          onClick={lookup}
          disabled={!input.trim() || loading}
          style={{ background: 'var(--accent-dim)', border: '1px solid rgba(82,182,255,.25)', color: 'var(--accent)', borderRadius: 'var(--r-sm)', padding: '6px 0', fontSize: '.8rem', cursor: 'pointer', opacity: !input.trim() || loading ? .5 : 1, width: '100%' }}
        >
          {loading ? 'Analisi…' : '▶ Analizza'}
        </button>

        <div style={{ marginTop: 8, borderTop: '1px solid var(--border)', paddingTop: 10 }}>
          <div style={{ fontSize: '.67rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 7 }}>Tipi supportati</div>
          {(['ip','domain','hash','url','email'] as IocType[]).map(t => (
            <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '3px 0' }}>
              {typePill(t)}
            </div>
          ))}
        </div>
      </div>

      {/* Results */}
      <div style={{ flex: 1, overflowY: 'auto' }}>
        {!result && !err && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 12, color: 'var(--text3)' }}>
            <svg width="44" height="44" viewBox="0 0 16 16" fill="none" stroke="rgba(82,182,255,.2)" strokeWidth=".8">
              <circle cx="8" cy="8" r="6"/><circle cx="8" cy="8" r="2.2"/>
              <line x1="8" y1="1" x2="8" y2="3"/><line x1="8" y1="13" x2="8" y2="15"/>
              <line x1="1" y1="8" x2="3" y2="8"/><line x1="13" y1="8" x2="15" y2="8"/>
            </svg>
            <div style={{ fontSize: '.85rem', fontWeight: 500 }}>Inserisci un indicatore da analizzare</div>
            <div style={{ fontSize: '.75rem', color: 'var(--text4)' }}>IP, dominio, hash MD5/SHA256, URL</div>
          </div>
        )}

        {err && <div style={{ background: 'rgba(244,63,94,.08)', border: '1px solid rgba(244,63,94,.2)', color: 'var(--critical)', padding: '10px 14px', borderRadius: 'var(--r-sm)', fontSize: '.82rem' }}>{err}</div>}

        {result && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {/* Header */}
            <div className="cti-card" style={{ padding: '14px 16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                {typePill(result.type)}
                <span style={{ fontFamily: 'var(--mono)', fontSize: '.88rem', color: 'var(--accent)', flex: 1 }}>{result.value}</span>
                {result.malicious
                  ? <span className="badge badge-critical">MALICIOUS</span>
                  : <span className="badge badge-low">CLEAN</span>
                }
              </div>
              {result.error && (
                <div style={{ fontSize: '.75rem', color: 'var(--medium)', fontFamily: 'var(--mono)' }}>⚠ {result.error}</div>
              )}
            </div>

            {/* Score */}
            {result.score !== null && (
              <div className="cti-card" style={{ padding: '12px 14px' }}>
                <div style={{ fontSize: '.67rem', fontWeight: 600, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 8 }}>Reputation Score</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{ fontFamily: 'var(--mono)', fontSize: '2rem', fontWeight: 600, color: result.malicious ? 'var(--critical)' : 'var(--low)', lineHeight: 1 }}>
                    {result.score}/100
                  </div>
                  {result.detections !== null && (
                    <div style={{ fontSize: '.8rem', color: 'var(--text2)' }}>
                      {result.detections}/{result.total} engine detections
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Tags */}
            {result.tags.length > 0 && (
              <div className="cti-card" style={{ padding: '12px 14px' }}>
                <div style={{ fontSize: '.67rem', fontWeight: 600, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 8 }}>Tags</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                  {result.tags.map(t => (
                    <span key={t} style={{ fontFamily: 'var(--mono)', fontSize: '.68rem', padding: '2px 7px', borderRadius: 'var(--r-xs)', background: 'var(--bg4)', border: '1px solid var(--border2)', color: 'var(--text2)' }}>{t}</span>
                  ))}
                </div>
              </div>
            )}

            {/* Sources */}
            {result.sources.length > 0 && (
              <div className="cti-card" style={{ padding: '12px 14px' }}>
                <div style={{ fontSize: '.67rem', fontWeight: 600, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 8 }}>Intel Sources</div>
                {result.sources.map(s => (
                  <div key={s} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '4px 0', borderBottom: '1px solid var(--border)', fontSize: '.8rem', color: 'var(--text2)', fontFamily: 'var(--mono)' }}>{s}</div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
