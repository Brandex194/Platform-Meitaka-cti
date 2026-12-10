const DemoBanner = () => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px', background: 'var(--bg4)', borderRadius: 'var(--r-sm)', marginBottom: 12, border: '1px solid var(--border2)' }}>
    <span style={{ fontSize: '.72rem', color: 'var(--medium)', fontFamily: 'var(--mono)' }}>⚠ Dati dimostrativi — connettore dark web non attivo</span>
  </div>
)

export function DarkWeb() {
  const sources = [
    { name: 'RansomWatch', dot: 'var(--high)', status: 'online', count: 247 },
    { name: 'BreachForums', dot: 'var(--critical)', status: 'monitored', count: 89 },
    { name: 'Telegram CTI', dot: 'var(--low)', status: 'online', count: 134 },
    { name: 'XSS.is', dot: 'var(--medium)', status: 'crawling', count: 24 },
  ]

  const posts = [
    { src: 'RansomWatch', time: '2h fa', title: 'LockBit 3.0 pubblica nuovo victim: settore finanziario IT', severity: 'critical', excerpt: '...sistema bancario italiano, 120GB di dati esfiltrati...', entities: ['LockBit','FIN-IT'] },
    { src: 'Telegram CTI', time: '5h fa', title: 'CVE-2024-6387 exploit kit in vendita', severity: 'high', excerpt: '...RegreSSHion exploit, CVSS 8.1, funziona su OpenSSH 8.5-9.7...', entities: ['CVE-2024-6387','OpenSSH'] },
    { src: 'BreachForums', time: '1g fa', title: 'Database leak - 50k email/password combo', severity: 'medium', excerpt: '...settore retail europeo, formato email:password plaintext...', entities: ['credential-dump'] },
  ]

  const sevColor = (s: string) => s === 'critical' ? 'var(--critical)' : s === 'high' ? 'var(--high)' : 'var(--medium)'

  return (
    <div data-testid="darkweb-page" style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 100px)', overflow: 'hidden' }}>
      <DemoBanner />
    <div style={{ display: 'flex', flex: 1, overflow: 'hidden', gap: 0 }}>
      {/* Sources sidebar */}
      <div style={{ width: 200, flexShrink: 0, background: 'var(--bg2)', borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column', overflowY: 'auto' }}>
        <div style={{ padding: '10px 11px', borderBottom: '1px solid var(--border)', fontSize: '.82rem', fontWeight: 600, color: 'var(--text)' }}>Dark Web Monitoring</div>
        <div style={{ padding: '4px 3px', flex: 1 }}>
          {sources.map(s => (
            <div key={s.name} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '6px 8px', borderRadius: 'var(--r-sm)', margin: '1px', cursor: 'pointer', fontSize: '.79rem', color: 'var(--text3)', border: '1px solid transparent' }}>
              <span style={{ width: 5, height: 5, borderRadius: '50%', background: s.dot, flexShrink: 0 }} />
              <span style={{ flex: 1 }}>{s.name}</span>
              <span style={{ fontSize: '.62rem', fontFamily: 'var(--mono)', padding: '1px 5px', borderRadius: 3, background: 'rgba(100,116,139,.1)', color: 'var(--text3)' }}>{s.count}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Feed */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <div style={{ padding: '7px 11px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 5, background: 'var(--bg2)', flexShrink: 0 }}>
          <input placeholder="Cerca nel dark web feed…" style={{ flex: 1, background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 'var(--r-sm)', padding: '5px 9px', fontFamily: 'var(--mono)', fontSize: '.79rem', color: 'var(--text)', outline: 'none' }} />
          {['All','Critical','High','Leaks'].map(f => (
            <button key={f} style={{ background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 'var(--r-xs)', padding: '3px 8px', fontSize: '.73rem', color: 'var(--text3)', cursor: 'pointer' }}>{f}</button>
          ))}
        </div>
        <div style={{ flex: 1, overflowY: 'auto', padding: 10 }}>
          {posts.map((p, i) => (
            <div key={i} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderLeft: `2px solid ${sevColor(p.severity)}`, borderRadius: 'var(--r-md)', padding: 11, marginBottom: 7, cursor: 'pointer' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 7, flexWrap: 'wrap' }}>
                <span style={{ fontFamily: 'var(--mono)', fontSize: '.67rem', color: 'var(--accent)', background: 'var(--accent-dim)', padding: '1px 5px', borderRadius: 3 }}>{p.src}</span>
                <span className={`badge badge-${p.severity}`}>{p.severity.toUpperCase()}</span>
                <span style={{ marginLeft: 'auto', fontFamily: 'var(--mono)', fontSize: '.67rem', color: 'var(--text3)' }}>{p.time}</span>
              </div>
              <div style={{ fontSize: '.86rem', fontWeight: 500, color: 'var(--text)', marginBottom: 5, lineHeight: 1.4 }}>{p.title}</div>
              <div style={{ fontFamily: 'var(--mono)', fontSize: '.77rem', color: 'var(--text3)', background: 'var(--bg3)', padding: '7px 9px', borderRadius: 'var(--r-sm)', borderLeft: '2px solid var(--border2)', marginBottom: 7 }}>{p.excerpt}</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
                {p.entities.map(e => (
                  <span key={e} style={{ fontSize: '.67rem', padding: '1px 6px', borderRadius: 'var(--r-xs)', fontFamily: 'var(--mono)', cursor: 'pointer', border: '1px solid rgba(249,115,22,.2)', background: 'rgba(249,115,22,.08)', color: 'var(--high)' }}>{e}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
    </div>
  )
}
