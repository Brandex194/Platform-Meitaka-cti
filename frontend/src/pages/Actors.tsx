import { useState } from 'react'

type Actor = {
  id: string; name: string; type: string; origin: string; active: boolean
  ttps: string[]; sectors: string[]
  aliases: string[]; motivation: string; firstSeen: string; lastSeen: string
  description: string; mitreGroups: string
}

const ACTORS: Actor[] = [
  { id: 'apt28', name: 'APT28 (Fancy Bear)', type: 'APT', origin: 'Russia', active: true,
    ttps: ['Phishing','C2','Lateral Movement','Credential Harvesting'], sectors: ['Government','Energy','Finance'],
    aliases: ['Sofacy','Pawn Storm','Strontium'], motivation: 'Spionaggio geopolitico', firstSeen: '2004', lastSeen: '2024-11',
    description: 'Gruppo APT riconducibile all\'intelligence militare russa (GRU). Utilizza phishing mirato e exploit 0-day per colpire infrastrutture governative e difesa.',
    mitreGroups: 'G0007' },
  { id: 'lazarus', name: 'Lazarus Group', type: 'APT', origin: 'North Korea', active: true,
    ttps: ['Supply Chain','Cryptojacking','Ransomware','SWIFT Attacks'], sectors: ['Finance','Healthcare','Defense'],
    aliases: ['Hidden Cobra','Zinc','Nickel Academy'], motivation: 'Guadagno finanziario + spionaggio',
    firstSeen: '2009', lastSeen: '2024-12',
    description: 'Gruppo sponsorizzato dalla Corea del Nord. Responsabile di attacchi a banche SWIFT, exchange crypto e supply chain (SolarWinds-linked). Usa WannaCry e Operation AppleJeus.',
    mitreGroups: 'G0032' },
  { id: 'lockbit', name: 'LockBit 3.0', type: 'RaaS', origin: 'Unknown', active: true,
    ttps: ['Ransomware','Data Exfiltration','Double Extortion','RaaS Model'], sectors: ['All'],
    aliases: ['LockBit Black','ABCD'], motivation: 'Estorsione finanziaria', firstSeen: '2019', lastSeen: '2024-12',
    description: 'Il gruppo ransomware più attivo al mondo. Modello RaaS con affiliati. Usa doppia estorsione: cifra i dati e minaccia pubblicazione. Infrastruttura parzialmente smantellata nel 2024 (Operation Cronos).',
    mitreGroups: 'G1030' },
  { id: 'clop', name: 'Cl0p', type: 'RaaS', origin: 'Unknown', active: false,
    ttps: ['Zero-day','Mass Exploitation','Data Leak','MOVEit Campaign'], sectors: ['Finance','Legal','Healthcare'],
    aliases: ['TA505','LACE TEMPEST'], motivation: 'Estorsione finanziaria', firstSeen: '2019', lastSeen: '2024-08',
    description: 'Autore della campagna MOVEit (CVE-2023-34362) che ha colpito migliaia di organizzazioni. Specializzato in exploit mass-exploitation di applicativi file transfer (Accellion, GoAnywhere, MOVEit).',
    mitreGroups: 'G0154' },
]

export function Actors() {
  const [selected, setSelected] = useState<Actor | null>(null)

  const dot = (active: boolean) => (
    <span style={{ width: 7, height: 7, borderRadius: '50%', background: active ? 'var(--low)' : 'var(--text4)', display: 'inline-block', animation: active ? 'pulse 2s infinite' : undefined }} />
  )

  return (
    <div data-testid="actors-page" style={{ display: 'flex', gap: 14, height: 'calc(100vh - 100px)', overflow: 'hidden' }}>
      {/* List */}
      <div style={{ flex: selected ? '0 0 340px' : '1', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 7 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <h1 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)' }}>Threat Actor Intelligence</h1>
          <span style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', color: 'var(--text3)' }}>{ACTORS.length} tracked · {ACTORS.filter(a => a.active).length} active</span>
        </div>
        {ACTORS.map(a => (
          <div key={a.id} className="cti-card" onClick={() => setSelected(selected?.id === a.id ? null : a)}
            style={{ padding: '11px 14px', cursor: 'pointer', borderColor: selected?.id === a.id ? 'var(--accent)' : undefined }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              {dot(a.active)}
              <span style={{ fontWeight: 600, color: 'var(--text)', fontSize: '.88rem', flex: 1 }}>{a.name}</span>
              <span className={`badge badge-${a.type === 'APT' ? 'accent' : 'high'}`}>{a.type}</span>
              <span style={{ fontFamily: 'var(--mono)', fontSize: '.71rem', color: 'var(--text3)' }}>{a.origin}</span>
            </div>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 5 }}>
              {a.ttps.slice(0,3).map(t => (
                <span key={t} style={{ fontFamily: 'var(--mono)', fontSize: '.66rem', padding: '1px 6px', borderRadius: 'var(--r-xs)', background: 'var(--bg4)', border: '1px solid var(--border2)', color: 'var(--text3)' }}>{t}</span>
              ))}
            </div>
            <div style={{ fontSize: '.71rem', color: 'var(--text3)' }}>
              Settori: <span style={{ color: 'var(--text2)' }}>{a.sectors.join(', ')}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Detail panel */}
      {selected && (
        <div style={{ flex: 1, overflowY: 'auto', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                {dot(selected.active)}
                <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text)', margin: 0 }}>{selected.name}</h2>
              </div>
              <div style={{ fontSize: '.71rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>MITRE: {selected.mitreGroups} · {selected.origin}</div>
            </div>
            <button onClick={() => setSelected(null)} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', fontSize: '1rem', padding: '0 4px' }}>✕</button>
          </div>

          <p style={{ fontSize: '.82rem', color: 'var(--text2)', lineHeight: 1.7, margin: 0 }}>{selected.description}</p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {[
              { l: 'Tipo', v: selected.type },
              { l: 'Motivazione', v: selected.motivation },
              { l: 'Prima attività', v: selected.firstSeen },
              { l: 'Ultima attività', v: selected.lastSeen },
            ].map(r => (
              <div key={r.l} style={{ background: 'var(--bg3)', borderRadius: 'var(--r-sm)', padding: '8px 10px' }}>
                <div style={{ fontSize: '.63rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 3 }}>{r.l}</div>
                <div style={{ fontSize: '.82rem', color: 'var(--text)', fontWeight: 500 }}>{r.v}</div>
              </div>
            ))}
          </div>

          <div>
            <div style={{ fontSize: '.63rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 6 }}>TTP / Tecniche</div>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
              {selected.ttps.map(t => (
                <span key={t} style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', padding: '2px 8px', borderRadius: 'var(--r-xs)', background: 'rgba(82,182,255,.08)', border: '1px solid rgba(82,182,255,.15)', color: 'var(--accent)' }}>{t}</span>
              ))}
            </div>
          </div>

          <div>
            <div style={{ fontSize: '.63rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 6 }}>Alias noti</div>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
              {selected.aliases.map(a => (
                <span key={a} style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', padding: '2px 8px', borderRadius: 'var(--r-xs)', background: 'var(--bg4)', border: '1px solid var(--border2)', color: 'var(--text3)' }}>{a}</span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
