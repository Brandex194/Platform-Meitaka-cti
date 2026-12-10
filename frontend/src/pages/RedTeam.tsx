import { useState } from 'react'

const DemoBanner = () => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px', background: 'var(--bg4)', borderRadius: 'var(--r-sm)', marginBottom: 12, border: '1px solid var(--border2)' }}>
    <span style={{ fontSize: '.72rem', color: 'var(--medium)', fontFamily: 'var(--mono)' }}>⚠ Dati dimostrativi — funzionalità Red Team non ancora attiva</span>
  </div>
)

type RTView = 'overview' | 'mitre' | 'playbook'

const MITRE_TACTICS = [
  { id: 'TA0001', name: 'Reconnaissance',   techniques: 4 },
  { id: 'TA0002', name: 'Resource Dev',      techniques: 2 },
  { id: 'TA0003', name: 'Initial Access',    techniques: 7 },
  { id: 'TA0004', name: 'Execution',         techniques: 6 },
  { id: 'TA0005', name: 'Persistence',       techniques: 9 },
  { id: 'TA0006', name: 'Priv. Escalation',  techniques: 5 },
  { id: 'TA0007', name: 'Defense Evasion',   techniques: 11 },
  { id: 'TA0008', name: 'Credential Access', techniques: 8 },
  { id: 'TA0009', name: 'Discovery',         techniques: 7 },
  { id: 'TA0010', name: 'Lateral Movement',  techniques: 4 },
  { id: 'TA0011', name: 'Collection',        techniques: 5 },
  { id: 'TA0040', name: 'Exfiltration',      techniques: 6 },
  { id: 'TA0041', name: 'Impact',            techniques: 7 },
]

const PLAYBOOK_STEPS = [
  { phase: 'Recon',       name: 'OSINT Footprinting (beta-finance.it)',        status: 'done',    mitre: 'T1591' },
  { phase: 'Access',      name: 'Password Spray — Active Directory',           status: 'done',    mitre: 'T1110.003' },
  { phase: 'Access',      name: 'Phishing Simulation — CFO Beta Finance',      status: 'active',  mitre: 'T1566.001' },
  { phase: 'Persistence', name: 'Scheduled Task su finance-app',               status: 'pending', mitre: 'T1053' },
  { phase: 'Exfil',       name: 'DNS Exfiltration — dati pagamento',           status: 'pending', mitre: 'T1048' },
]

const STEP_COLOR = { done: 'var(--low)', active: 'var(--accent)', pending: 'var(--text4)' }
const STEP_LABEL = { done: 'Completato', active: 'In corso', pending: 'In attesa' }

export function RedTeam() {
  const [view, setView] = useState<RTView>('overview')

  const navItem = (v: RTView, label: string) => (
    <button onClick={() => setView(v)} style={{ display: 'block', width: '100%', textAlign: 'left', background: view === v ? 'var(--accent-dim)' : 'none', border: view === v ? '1px solid rgba(82,182,255,.15)' : '1px solid transparent', borderRadius: 'var(--r-xs)', padding: '5px 8px', fontSize: '.79rem', color: view === v ? 'var(--accent)' : 'var(--text3)', cursor: 'pointer', marginBottom: 2 }}>
      {label}
    </button>
  )

  return (
    <div data-testid="redteam-page" style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 100px)', overflow: 'hidden' }}>
      <DemoBanner />
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Left nav */}
        <div style={{ width: 180, flexShrink: 0, background: 'var(--bg2)', borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column', overflowY: 'auto', padding: '10px 8px' }}>
          <div style={{ padding: '2px 4px 10px', borderBottom: '1px solid var(--border)', marginBottom: 8 }}>
            <div style={{ fontSize: '.82rem', fontWeight: 600, color: 'var(--critical)' }}>Red Team Ops</div>
            <div style={{ fontSize: '.64rem', color: 'var(--text3)', fontFamily: 'var(--mono)', marginTop: 2 }}>Adversary Simulation</div>
          </div>
          <div style={{ fontSize: '.62rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 4 }}>Engagement</div>
          {navItem('overview', '📋 Overview')}
          {navItem('playbook', '📄 Playbook')}
          <div style={{ fontSize: '.62rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.08em', margin: '10px 0 4px' }}>Framework</div>
          {navItem('mitre', '🗂 MITRE ATT&CK')}
        </div>

        {/* Main content */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '14px 18px' }}>
          {view === 'overview' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8 }}>
                {[
                  { label: 'Engagement attivi', val: 1, color: 'var(--accent)'  },
                  { label: 'Steps completati',  val: 2, color: 'var(--low)'     },
                  { label: 'Findings',          val: 4, color: 'var(--high)'    },
                ].map(k => (
                  <div key={k.label} className="cti-card" style={{ padding: 12, textAlign: 'center' }}>
                    <div style={{ fontFamily: 'var(--mono)', fontSize: '1.6rem', fontWeight: 600, color: k.color, lineHeight: 1, marginBottom: 2 }}>{k.val}</div>
                    <div style={{ fontSize: '.67rem', color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.05em' }}>{k.label}</div>
                  </div>
                ))}
              </div>

              <div className="cti-card">
                <div className="cti-card-header"><h2 className="cti-card-title">Engagement attivo: Beta Finance — Red Team Q4 2026</h2></div>
                <div className="cti-card-body">
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    {[
                      { l: 'Target',    v: 'beta-finance.it / finance-app' },
                      { l: 'Tipo',      v: 'Full Red Team + Phishing'      },
                      { l: 'Inizio',    v: '01/10/2026'                    },
                      { l: 'Scadenza',  v: '31/12/2026'                    },
                    ].map(r => (
                      <div key={r.l}>
                        <div style={{ fontSize: '.67rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 2 }}>{r.l}</div>
                        <div style={{ fontSize: '.82rem', color: 'var(--text2)', fontFamily: 'var(--mono)' }}>{r.v}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="cti-card">
                <div className="cti-card-header"><h2 className="cti-card-title">Findings</h2></div>
                <div className="cti-card-body">
                  {[
                    { sev: 'critical', title: 'Password spray riuscito — utente AD compromesso (helpdesk@betafinance.it)', mitre: 'T1110.003' },
                    { sev: 'high',     title: 'Lateral movement via SMB relay — accesso a fileserver Finance',              mitre: 'T1021.002' },
                    { sev: 'high',     title: 'Credenziali in chiaro nella memoria di processo (LSASS)',                    mitre: 'T1003.001' },
                    { sev: 'medium',   title: 'Cipher TLS debole negoziato su payment-gw:8443',                            mitre: 'T1040'     },
                  ].map((f, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '7px 0', borderBottom: i < 3 ? '1px solid var(--border)' : 'none' }}>
                      <span className={`badge badge-${f.sev}`}>{f.sev}</span>
                      <span style={{ flex: 1, fontSize: '.81rem', color: 'var(--text2)' }}>{f.title}</span>
                      <span style={{ fontFamily: 'var(--mono)', fontSize: '.68rem', color: 'var(--text4)', background: 'var(--bg3)', padding: '1px 5px', borderRadius: 3 }}>{f.mitre}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {view === 'playbook' && (
            <div>
              <h1 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)', marginBottom: 16 }}>Playbook — Beta Finance Q4 2026</h1>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {PLAYBOOK_STEPS.map((s, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', background: 'var(--bg2)', border: '1px solid var(--border)', borderLeft: `2px solid ${STEP_COLOR[s.status as keyof typeof STEP_COLOR]}`, borderRadius: 'var(--r-sm)' }}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: STEP_COLOR[s.status as keyof typeof STEP_COLOR], flexShrink: 0 }} />
                    <span style={{ fontSize: '.67rem', color: 'var(--text4)', fontFamily: 'var(--mono)', background: 'var(--bg3)', padding: '1px 6px', borderRadius: 3, flexShrink: 0 }}>{s.phase}</span>
                    <span style={{ flex: 1, fontSize: '.82rem', color: 'var(--text)' }}>{s.name}</span>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: '.68rem', color: 'var(--text4)' }}>{s.mitre}</span>
                    <span style={{ fontSize: '.68rem', color: STEP_COLOR[s.status as keyof typeof STEP_COLOR], fontFamily: 'var(--mono)' }}>{STEP_LABEL[s.status as keyof typeof STEP_LABEL]}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {view === 'mitre' && (
            <div>
              <h1 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)', marginBottom: 16 }}>MITRE ATT&amp;CK Navigator</h1>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: 6 }}>
                {MITRE_TACTICS.map(t => (
                  <div key={t.id} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--r-sm)', padding: '8px 10px', cursor: 'pointer' }}>
                    <div style={{ fontSize: '.67rem', fontFamily: 'var(--mono)', color: 'var(--text4)', marginBottom: 3 }}>{t.id}</div>
                    <div style={{ fontSize: '.79rem', fontWeight: 500, color: 'var(--text2)', marginBottom: 4, lineHeight: 1.3 }}>{t.name}</div>
                    <div style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', color: 'var(--accent)' }}>{t.techniques} tecniche</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
