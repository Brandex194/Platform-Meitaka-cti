import { useState } from 'react'

const DemoBanner = () => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px', background: 'var(--bg4)', borderRadius: 'var(--r-sm)', marginBottom: 12, border: '1px solid var(--border2)' }}>
    <span style={{ fontSize: '.72rem', color: 'var(--medium)', fontFamily: 'var(--mono)' }}>⚠ Dati dimostrativi — scanner non connesso ad agent reali</span>
  </div>
)

type ScanStatus = 'idle' | 'running' | 'done'
type ScanResult = { check: string; status: 'ok' | 'warn' | 'fail'; detail: string }

const PACKAGES = [
  { id: 'ssl',     label: 'SSL/TLS',      desc: 'Certificate, cipher suites, HSTS' },
  { id: 'ports',   label: 'Open Ports',   desc: 'Common TCP port sweep' },
  { id: 'headers', label: 'HTTP Headers', desc: 'Security headers & CORS' },
  { id: 'owasp',   label: 'OWASP Top 10', desc: 'XSS, SQLi, CSRF basics' },
]

// Per-client preset targets
const CLIENT_PRESETS = [
  { client: 'Beta Finance',     target: 'https://finance-app.betafinance.it',  level: 'critical' },
  { client: 'ACME Corp',        target: 'https://erp-portal.acmecorp.it',      level: 'high'     },
  { client: 'Gamma Healthcare', target: 'https://patient-portal.gammahc.it',   level: 'high'     },
  { client: 'Delta Energy',     target: 'https://scada-web.deltaenergy.it',    level: 'critical' },
  { client: 'Epsilon Retail',   target: 'https://ecommerce-fe.epsilon.it',     level: 'medium'   },
]

const DEMO_RESULTS: Record<string, ScanResult[]> = {
  default: [
    { check: 'SSL Certificate',  status: 'ok',   detail: 'Valid, 365d remaining, TLS 1.3' },
    { check: 'HSTS',             status: 'warn', detail: 'Header present ma max-age < 1 anno' },
    { check: 'Open Ports',       status: 'warn', detail: '22 (SSH), 80, 443, 8080 open' },
    { check: 'X-Frame-Options',  status: 'fail', detail: 'Mancante — rischio clickjacking' },
    { check: 'CSP Header',       status: 'fail', detail: 'Content-Security-Policy assente' },
    { check: 'SQLi probe',       status: 'ok',   detail: 'Nessun injection point ovvio' },
    { check: 'XSS probe',        status: 'ok',   detail: 'Payload base riflessi correttamente' },
  ],
  finance: [
    { check: 'SSL Certificate',  status: 'ok',   detail: 'Valid, TLS 1.3, certificato EV' },
    { check: 'HSTS',             status: 'ok',   detail: 'max-age=31536000; includeSubDomains' },
    { check: 'Open Ports',       status: 'warn', detail: '443, 8443, 3306 (MySQL esposto)' },
    { check: 'X-Frame-Options',  status: 'ok',   detail: 'DENY impostato correttamente' },
    { check: 'CSP Header',       status: 'warn', detail: 'CSP presente ma con unsafe-inline' },
    { check: 'SQLi probe',       status: 'fail', detail: 'Possibile injection su /api/search' },
    { check: 'XSS probe',        status: 'ok',   detail: 'Input sanitizzato' },
  ],
}

const STATUS_COLOR = { ok: 'var(--low)', warn: 'var(--medium)', fail: 'var(--critical)' }
const STATUS_ICON  = { ok: '✓', warn: '⚠', fail: '✗' }
const LEVEL_BORDER: Record<string, string> = { critical: 'var(--critical)', high: 'var(--high)', medium: 'var(--medium)' }

export function SecurityScanner() {
  const [target, setTarget] = useState('')
  const [pkgs, setPkgs] = useState<Set<string>>(new Set(['ssl', 'headers']))
  const [status, setStatus] = useState<ScanStatus>('idle')
  const [results, setResults] = useState<ScanResult[] | null>(null)
  const [progress, setProgress] = useState(0)
  const [scannedTarget, setScannedTarget] = useState('')

  async function runScan(t?: string) {
    const tgt = t ?? target
    if (!tgt.trim()) return
    if (t) setTarget(t)
    setScannedTarget(tgt)
    setStatus('running'); setResults(null); setProgress(0)
    for (let i = 10; i <= 100; i += 10) {
      await new Promise(r => setTimeout(r, 180))
      setProgress(i)
    }
    const isFinance = tgt.includes('finance') || tgt.includes('betafinance')
    setResults(isFinance ? DEMO_RESULTS.finance : DEMO_RESULTS.default)
    setStatus('done')
  }

  const inp = { background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 'var(--r-sm)', color: 'var(--text)', padding: '6px 10px', fontSize: '.8rem', outline: 'none', fontFamily: 'var(--mono)' }

  const summary = results ? { ok: results.filter(r => r.status === 'ok').length, warn: results.filter(r => r.status === 'warn').length, fail: results.filter(r => r.status === 'fail').length } : null

  return (
    <div data-testid="scanner-page" style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 100px)', overflow: 'hidden' }}>
      <DemoBanner />
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Sidebar */}
        <div style={{ width: 240, flexShrink: 0, background: 'var(--bg2)', borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column', overflowY: 'auto' }}>
          <div style={{ padding: '10px 11px', borderBottom: '1px solid var(--border)' }}>
            <div style={{ fontSize: '.82rem', fontWeight: 600, color: 'var(--text)', marginBottom: 2 }}>Security Scanner</div>
            <div style={{ fontSize: '.67rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>SSL · Ports · Headers · OWASP</div>
          </div>

          <div style={{ padding: '10px 11px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div>
              <div style={{ fontSize: '.67rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 4 }}>Target</div>
              <input style={{ ...inp, width: '100%' }} placeholder="https://example.com o IP" value={target} onChange={e => setTarget(e.target.value)} onKeyDown={e => e.key === 'Enter' && runScan()} />
            </div>

            <div>
              <div style={{ fontSize: '.67rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 6 }}>Scan Package</div>
              {PACKAGES.map(p => (
                <label key={p.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 7, padding: '4px 0', cursor: 'pointer' }}>
                  <input type="checkbox" checked={pkgs.has(p.id)} onChange={e => { const s = new Set(pkgs); e.target.checked ? s.add(p.id) : s.delete(p.id); setPkgs(s) }} style={{ marginTop: 2, flexShrink: 0 }} />
                  <div>
                    <div style={{ fontSize: '.79rem', color: 'var(--text2)', fontWeight: 500 }}>{p.label}</div>
                    <div style={{ fontSize: '.67rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>{p.desc}</div>
                  </div>
                </label>
              ))}
            </div>

            <button onClick={() => runScan()} disabled={!target.trim() || status === 'running'}
              style={{ background: 'var(--accent-dim)', border: '1px solid rgba(82,182,255,.25)', color: 'var(--accent)', borderRadius: 'var(--r-sm)', padding: '6px 18px', fontSize: '.8rem', cursor: 'pointer', opacity: !target.trim() || status === 'running' ? .5 : 1 }}>
              {status === 'running' ? '⏱ Scanning…' : '▶ Avvia Scan'}
            </button>

            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }}>
              <div style={{ fontSize: '.67rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 6 }}>Asset clienti</div>
              {CLIENT_PRESETS.map(p => (
                <button key={p.target} onClick={() => runScan(p.target)}
                  style={{ display: 'block', width: '100%', textAlign: 'left', background: scannedTarget === p.target ? 'var(--accent-dim)' : 'transparent', border: `1px solid ${scannedTarget === p.target ? 'rgba(82,182,255,.2)' : 'transparent'}`, borderLeft: `2px solid ${LEVEL_BORDER[p.level] ?? 'var(--border2)'}`, borderRadius: 'var(--r-xs)', padding: '5px 8px', fontSize: '.75rem', cursor: 'pointer', marginBottom: 3 }}>
                  <div style={{ color: scannedTarget === p.target ? 'var(--accent)' : 'var(--text2)', fontWeight: 500 }}>{p.client}</div>
                  <div style={{ fontSize: '.64rem', color: 'var(--text4)', fontFamily: 'var(--mono)', marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.target.replace('https://', '')}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Results */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '14px 18px' }}>
          {status === 'idle' && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 12, color: 'var(--text3)' }}>
              <svg width="48" height="48" viewBox="0 0 16 16" fill="none" stroke="rgba(82,182,255,.2)" strokeWidth=".8">
                <circle cx="8" cy="8" r="5"/><path d="M8 3v5l3 2" strokeLinecap="round"/><circle cx="8" cy="8" r="1.5" fill="rgba(82,182,255,.2)" stroke="none"/>
              </svg>
              <div style={{ fontSize: '.85rem', fontWeight: 500 }}>Inserisci un target o seleziona un asset cliente</div>
              <div style={{ fontSize: '.75rem', color: 'var(--text4)' }}>URL · IP · dominio</div>
            </div>
          )}

          {status === 'running' && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 16, color: 'var(--text3)' }}>
              <div style={{ fontFamily: 'var(--mono)', fontSize: '.82rem' }}>Scanning {scannedTarget}…</div>
              <div style={{ width: 280, height: 4, background: 'var(--bg3)', borderRadius: 2, overflow: 'hidden' }}>
                <div style={{ height: '100%', background: 'var(--accent)', borderRadius: 2, width: `${progress}%`, transition: 'width .2s' }} />
              </div>
              <div style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', color: 'var(--text4)' }}>{progress}%</div>
            </div>
          )}

          {status === 'done' && results && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8 }}>
                {[
                  { label: 'OK',         count: summary!.ok,   color: 'var(--low)'      },
                  { label: 'Avvertenze', count: summary!.warn, color: 'var(--medium)'   },
                  { label: 'Critici',    count: summary!.fail, color: 'var(--critical)' },
                ].map(s => (
                  <div key={s.label} className="cti-card" style={{ padding: 10, textAlign: 'center' }}>
                    <div style={{ fontFamily: 'var(--mono)', fontSize: '1.5rem', fontWeight: 600, color: s.color, lineHeight: 1 }}>{s.count}</div>
                    <div style={{ fontSize: '.67rem', color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.05em', marginTop: 3 }}>{s.label}</div>
                  </div>
                ))}
              </div>

              <div className="cti-card">
                <div className="cti-card-header">
                  <h2 className="cti-card-title">Risultati per {scannedTarget.replace('https://', '')}</h2>
                </div>
                <div className="cti-card-body">
                  {results.map((r, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '7px 0', borderBottom: i < results.length - 1 ? '1px solid var(--border)' : 'none' }}>
                      <span style={{ width: 20, height: 20, borderRadius: 'var(--r-xs)', background: `${STATUS_COLOR[r.status]}18`, border: `1px solid ${STATUS_COLOR[r.status]}33`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '.72rem', color: STATUS_COLOR[r.status], flexShrink: 0, fontWeight: 700 }}>{STATUS_ICON[r.status]}</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '.82rem', fontWeight: 500, color: 'var(--text)', marginBottom: 2 }}>{r.check}</div>
                        <div style={{ fontSize: '.75rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>{r.detail}</div>
                      </div>
                      <span style={{ fontSize: '.68rem', padding: '1px 6px', borderRadius: 'var(--r-xs)', background: `${STATUS_COLOR[r.status]}18`, color: STATUS_COLOR[r.status], fontFamily: 'var(--mono)', flexShrink: 0 }}>{r.status.toUpperCase()}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
