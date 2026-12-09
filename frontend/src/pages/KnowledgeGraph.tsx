export function KnowledgeGraph() {
  return (
    <div data-testid="graph-page" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 'calc(100vh - 100px)', gap: 14, color: 'var(--text3)' }}>
      <svg width="52" height="52" viewBox="0 0 16 16" fill="none" stroke="rgba(82,182,255,.25)" strokeWidth=".8">
        <circle cx="8" cy="8" r="2"/>
        <circle cx="2" cy="4" r="1.5"/><circle cx="14" cy="4" r="1.5"/>
        <circle cx="2" cy="12" r="1.5"/><circle cx="14" cy="12" r="1.5"/>
        <line x1="8" y1="6" x2="2" y2="4"/><line x1="8" y1="6" x2="14" y2="4"/>
        <line x1="8" y1="10" x2="2" y2="12"/><line x1="8" y1="10" x2="14" y2="12"/>
      </svg>
      <div style={{ fontSize: '.9rem', fontWeight: 600, color: 'var(--text2)' }}>Knowledge Graph</div>
      <div style={{ fontSize: '.8rem', color: 'var(--text4)', textAlign: 'center', maxWidth: 300, lineHeight: 1.65 }}>
        Visualizzazione delle relazioni tra threat actors, campagne, asset e IOC.
        In sviluppo — disponibile nella prossima release.
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        {[
          { dot: 'var(--critical)', label: 'Threat Actor' },
          { dot: 'var(--high)', label: 'Campaign' },
          { dot: 'var(--accent)', label: 'Asset' },
          { dot: 'var(--medium)', label: 'IOC' },
        ].map(l => (
          <div key={l.label} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '.72rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: l.dot, flexShrink: 0 }} />
            {l.label}
          </div>
        ))}
      </div>
    </div>
  )
}
