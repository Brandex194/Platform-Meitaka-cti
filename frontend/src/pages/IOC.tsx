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

const EXAMPLES: IocResult[] = [
  {
    value: '185.220.101.47',
    type: 'ip',
    malicious: true,
    score: 92,
    detections: 54,
    total: 93,
    tags: ['tor-exit-node', 'ransomware', 'c2', 'scanner'],
    sources: ['VirusTotal', 'AbuseIPDB (confidence 100)', 'Spamhaus DROP', 'Emerging Threats'],
    last_seen: '2026-12-09T18:44:00Z',
  },
  {
    value: 'update-cdn-secure.ru',
    type: 'domain',
    malicious: true,
    score: 87,
    detections: 38,
    total: 93,
    tags: ['phishing', 'malware-distribution', 'newly-registered', 'lookalike'],
    sources: ['VirusTotal', 'OpenPhish', 'PhishTank', 'URLhaus'],
    last_seen: '2026-12-08T09:12:00Z',
  },
  {
    value: '3395856ce81f2b7382dee72602f798b642f14d8',
    type: 'hash',
    malicious: true,
    score: 98,
    detections: 68,
    total: 72,
    tags: ['ransomware', 'lockbit-3.0', 'packed', 'dropper', 'lateral-movement'],
    sources: ['VirusTotal', 'MalwareBazaar', 'ThreatFox', 'Hybrid Analysis'],
    last_seen: '2026-12-07T14:30:00Z',
  },
  {
    value: 'https://bit.ly/3xFakeLogin-acme',
    type: 'url',
    malicious: true,
    score: 76,
    detections: 22,
    total: 93,
    tags: ['phishing', 'credential-harvesting', 'redirect-chain', 'short-url'],
    sources: ['VirusTotal', 'OpenPhish', 'Google Safe Browsing'],
    last_seen: '2026-12-09T07:55:00Z',
  },
  {
    value: '8.8.8.8',
    type: 'ip',
    malicious: false,
    score: 2,
    detections: 1,
    total: 93,
    tags: ['dns-resolver', 'google'],
    sources: ['VirusTotal', 'AbuseIPDB (confidence 0)'],
    last_seen: '2026-12-09T20:00:00Z',
  },
]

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

function scoreColor(malicious: boolean, score: number | null) {
  if (score === null) return 'var(--text3)'
  if (score >= 70) return 'var(--critical)'
  if (score >= 40) return 'var(--high)'
  if (score >= 15) return 'var(--medium)'
  return 'var(--low)'
}

function fmtDate(d: string | null) {
  if (!d) return '—'
  return new Date(d).toLocaleString('it-IT')
}

export function IOC() {
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<IocResult | null>(null)
  const [err, setErr] = useState('')

  function loadExample(ex: IocResult) {
    setInput(ex.value)
    setErr('')
    setResult(ex)
  }

  async function lookup() {
    const v = input.trim()
    if (!v) return
    // Check if it matches an example
    const ex = EXAMPLES.find(e => e.value === v)
    if (ex) { setResult(ex); return }
    setErr(''); setLoading(true); setResult(null)
    try {
      setResult({
        value: v,
        type: detectType(v),
        malicious: false,
        score: null,
        detections: null,
        total: null,
        tags: [],
        sources: [],
        last_seen: null,
        error: 'Configura una API key (VirusTotal/AbuseIPDB) in API Keys per abilitare il lookup',
      })
    } catch (e) {
      setErr(String(e))
    } finally {
      setLoading(false)
    }
  }

  const inp = {
    background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 'var(--r-sm)',
    color: 'var(--text)', padding: '7px 11px', fontSize: '.82rem', outline: 'none',
    fontFamily: 'var(--mono)', width: '100%',
  }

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

        {/* Example indicators */}
        <div style={{ marginTop: 8, borderTop: '1px solid var(--border)', paddingTop: 10 }}>
          <div style={{ fontSize: '.67rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 7 }}>Esempi</div>
          {EXAMPLES.map(ex => (
            <button
              key={ex.value}
              onClick={() => loadExample(ex)}
              style={{
                width: '100%', background: result?.value === ex.value ? 'var(--bg4)' : 'transparent',
                border: `1px solid ${result?.value === ex.value ? 'var(--border2)' : 'transparent'}`,
                borderRadius: 'var(--r-xs)', padding: '5px 8px', cursor: 'pointer',
                display: 'flex', alignItems: 'center', gap: 7, marginBottom: 3, textAlign: 'left',
              }}
            >
              {typePill(ex.type)}
              <span style={{ fontFamily: 'var(--mono)', fontSize: '.67rem', color: 'var(--text2)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {ex.value}
              </span>
              <span style={{ fontFamily: 'var(--mono)', fontSize: '.63rem', color: ex.malicious ? 'var(--critical)' : 'var(--low)', flexShrink: 0 }}>
                {ex.malicious ? '✕' : '✓'}
              </span>
            </button>
          ))}
        </div>

        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }}>
          <div style={{ fontSize: '.67rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 7 }}>Tipi supportati</div>
          {(['ip', 'domain', 'hash', 'url', 'email'] as IocType[]).map(t => (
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
            <div style={{ fontSize: '.75rem', color: 'var(--text4)' }}>oppure seleziona un esempio dalla sidebar</div>
          </div>
        )}

        {err && (
          <div style={{ background: 'rgba(244,63,94,.08)', border: '1px solid rgba(244,63,94,.2)', color: 'var(--critical)', padding: '10px 14px', borderRadius: 'var(--r-sm)', fontSize: '.82rem' }}>{err}</div>
        )}

        {result && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {/* Header */}
            <div className="cti-card" style={{ padding: '14px 16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: result.error ? 8 : 0 }}>
                {typePill(result.type)}
                <span style={{ fontFamily: 'var(--mono)', fontSize: '.88rem', color: 'var(--accent)', flex: 1, wordBreak: 'break-all' }}>{result.value}</span>
                {result.malicious
                  ? <span className="badge badge-critical">MALICIOUS</span>
                  : <span className="badge badge-low">CLEAN</span>
                }
              </div>
              {result.last_seen && (
                <div style={{ fontSize: '.71rem', color: 'var(--text3)', fontFamily: 'var(--mono)', marginTop: 6 }}>
                  Ultimo avvistamento: {fmtDate(result.last_seen)}
                </div>
              )}
              {result.error && (
                <div style={{ fontSize: '.75rem', color: 'var(--medium)', fontFamily: 'var(--mono)', marginTop: 4 }}>⚠ {result.error}</div>
              )}
            </div>

            {/* Score + detections */}
            {result.score !== null && (
              <div className="cti-card" style={{ padding: '12px 14px' }}>
                <div style={{ fontSize: '.67rem', fontWeight: 600, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 10 }}>Reputation Score</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                  <div style={{ fontFamily: 'var(--mono)', fontSize: '2.4rem', fontWeight: 700, color: scoreColor(result.malicious, result.score), lineHeight: 1 }}>
                    {result.score}
                    <span style={{ fontSize: '1rem', fontWeight: 400, color: 'var(--text4)' }}>/100</span>
                  </div>
                  {result.detections !== null && (
                    <div>
                      <div style={{ fontFamily: 'var(--mono)', fontSize: '1.1rem', fontWeight: 600, color: 'var(--text2)' }}>
                        {result.detections}<span style={{ color: 'var(--text4)', fontWeight: 400 }}>/{result.total}</span>
                      </div>
                      <div style={{ fontSize: '.67rem', color: 'var(--text4)', textTransform: 'uppercase', letterSpacing: '.06em' }}>engine detections</div>
                    </div>
                  )}
                </div>
                {/* Score bar */}
                {result.score !== null && (
                  <div style={{ marginTop: 10, height: 4, background: 'var(--bg4)', borderRadius: 2, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${result.score}%`, background: scoreColor(result.malicious, result.score), borderRadius: 2, transition: 'width .5s' }} />
                  </div>
                )}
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

            {/* Intel sources */}
            {result.sources.length > 0 && (
              <div className="cti-card" style={{ padding: '12px 14px' }}>
                <div style={{ fontSize: '.67rem', fontWeight: 600, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 8 }}>Intel Sources</div>
                {result.sources.map((s, i) => (
                  <div key={s} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '5px 0', borderBottom: i < result.sources.length - 1 ? '1px solid var(--border)' : 'none', fontSize: '.8rem', color: 'var(--text2)', fontFamily: 'var(--mono)' }}>
                    <span style={{ color: 'var(--accent)', fontSize: '.7rem' }}>◆</span>
                    {s}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
