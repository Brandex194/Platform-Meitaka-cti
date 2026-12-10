import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { IntelReport } from '../types'

const TLP_COLOR: Record<string, string> = {
  WHITE: 'var(--text3)', GREEN: 'var(--low)', AMBER: 'var(--medium)', RED: 'var(--critical)',
}

const DEMO_REPORTS: IntelReport[] = [
  {
    id: 'demo-1',
    title: 'LockBit 3.0 — Campagna settore finanziario italiano',
    type: 'Threat Actor',
    date: '2026-12-09',
    tlp: 'AMBER',
    summary: 'LockBit 3.0 ha intensificato le operazioni contro istituti finanziari italiani nel Q4 2026. Sono stati rilevati tentativi di accesso alle infrastrutture di Beta Finance e ACME Corp tramite phishing mirato. Il vettore principale è una campagna di spear-phishing che sfrutta CVE-2024-6387 per ottenere accesso iniziale, seguita da lateral movement via SMB relay.',
    confidence: 87,
    affected: 'Settore finanziario, manifatturiero',
    iocs: ['185.220.101.47', 'update-cdn-secure.ru', '3395856ce81f2b7382dee726'],
    mitre: ['T1486', 'T1490', 'T1566.001', 'T1021.002'],
  },
  {
    id: 'demo-2',
    title: 'APT28 — Campagna contro healthcare europeo',
    type: 'Campaign',
    date: '2026-12-07',
    tlp: 'RED',
    summary: 'APT28 (Fancy Bear) ha intensificato le operazioni contro ospedali e provider healthcare europei a partire da novembre 2026. Gamma Healthcare risulta tra i target secondari identificati. Il gruppo utilizza spearphishing e implant personalizzati per esfiltrazione di dati clinici e ricerche mediche. Presenza di C2 su infrastruttura TOR.',
    confidence: 72,
    affected: 'Settore healthcare, ricerca medica',
    iocs: ['45.142.212.100', 'secure-health-update.net'],
    mitre: ['T1566.001', 'T1059.001', 'T1041', 'T1071.001'],
  },
  {
    id: 'demo-3',
    title: 'CVE-2024-6387 — RCE OpenSSH actively exploited',
    type: 'Vulnerability',
    date: '2026-12-05',
    tlp: 'GREEN',
    summary: 'La vulnerabilità CVE-2024-6387 (regreSSHion) in OpenSSH è sfruttata attivamente in campagne opportunistiche contro server esposti su internet. Delta Energy ha asset internet-facing potenzialmente vulnerabili. CISA ha aggiunto la CVE al KEV il 04/12/2026. Patch disponibile in OpenSSH ≥ 9.8p1.',
    confidence: 95,
    affected: 'Settore energy, infrastrutture critiche',
    iocs: ['89.248.165.0/24'],
    mitre: ['T1190', 'T1210'],
  },
  {
    id: 'demo-4',
    title: 'Cl0p — Campagna supply chain e-commerce',
    type: 'Campaign',
    date: '2026-12-02',
    tlp: 'AMBER',
    summary: 'Il gruppo Cl0p ha avviato una campagna di compromissione supply chain rivolta a provider di piattaforme e-commerce. Epsilon Retail è esposta tramite un fornitore di plugin per il proprio stack e-commerce. Il vettore iniziale sfrutta una vulnerabilità 0-day in un componente di terze parti. Raccomandato audit immediato delle dipendenze software.',
    confidence: 68,
    affected: 'Settore retail, e-commerce',
    iocs: ['http://malicious.shop/pay', 'cdn-static-assets.top'],
    mitre: ['T1195.002', 'T1486', 'T1485'],
  },
]

export function IntelReports() {
  const [selected, setSelected] = useState<IntelReport | null>(null)

  const { data = [], isLoading } = useQuery({
    queryKey: ['intel-reports'],
    queryFn: api.intelReports.list,
    staleTime: 5 * 60_000,
  })

  const reports = data.length > 0 ? data : DEMO_REPORTS
  const isDemo = !isLoading && data.length === 0

  return (
    <div data-testid="intel-reports-page" style={{ display: 'flex', gap: 14, height: 'calc(100vh - 100px)', overflow: 'hidden' }}>
      <div style={{ flex: selected ? '0 0 340px' : '1', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <h1 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)' }}>Intel Reports</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {isDemo && <span style={{ fontSize: '.67rem', color: 'var(--medium)', fontFamily: 'var(--mono)', background: 'rgba(234,179,8,.08)', padding: '1px 7px', borderRadius: 3, border: '1px solid rgba(234,179,8,.2)' }}>demo</span>}
            <span style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', color: 'var(--text3)' }}>{reports.length} report</span>
          </div>
        </div>

        {isLoading && <p style={{ color: 'var(--text3)', fontSize: '.82rem' }}>Caricamento…</p>}

        {reports.map(r => (
          <div key={r.id} className="cti-card" onClick={() => setSelected(selected?.id === r.id ? null : r)}
            style={{ padding: '13px 14px', cursor: 'pointer', borderColor: selected?.id === r.id ? 'var(--accent)' : undefined }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
              <span style={{ fontSize: '.86rem', fontWeight: 600, color: 'var(--text)', flex: 1 }}>{r.title}</span>
              <span className="badge badge-accent">{r.type}</span>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 5 }}>
              <span style={{ fontSize: '.71rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>{r.date}</span>
              <span style={{ fontSize: '.67rem', color: TLP_COLOR[r.tlp] ?? 'var(--text3)', fontFamily: 'var(--mono)', background: 'var(--bg4)', padding: '0 5px', borderRadius: 3 }}>TLP:{r.tlp}</span>
            </div>
            <div style={{ fontSize: '.78rem', color: 'var(--text3)', lineHeight: 1.6, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
              {r.summary}
            </div>
          </div>
        ))}
      </div>

      {selected && (
        <div style={{ flex: 1, overflowY: 'auto', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <span className="badge badge-accent">{selected.type}</span>
                <span style={{ fontSize: '.67rem', color: TLP_COLOR[selected.tlp] ?? 'var(--text3)', fontFamily: 'var(--mono)', background: 'var(--bg4)', padding: '0 5px', borderRadius: 3 }}>TLP:{selected.tlp}</span>
              </div>
              <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text)', margin: '4px 0' }}>{selected.title}</h2>
              <div style={{ fontSize: '.71rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>{selected.date}</div>
            </div>
            <button onClick={() => setSelected(null)} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', fontSize: '1rem', padding: '0 4px' }}>✕</button>
          </div>

          <p style={{ fontSize: '.82rem', color: 'var(--text2)', lineHeight: 1.7, margin: 0 }}>{selected.summary}</p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {[
              { l: 'Confidence', v: `${selected.confidence}%` },
              { l: 'Sistemi affetti', v: selected.affected },
            ].map(r => (
              <div key={r.l} style={{ background: 'var(--bg3)', borderRadius: 'var(--r-sm)', padding: '8px 10px' }}>
                <div style={{ fontSize: '.63rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 3 }}>{r.l}</div>
                <div style={{ fontSize: '.82rem', color: 'var(--text)', fontWeight: 500 }}>{r.v}</div>
              </div>
            ))}
          </div>

          {selected.iocs.length > 0 && (
            <div>
              <div style={{ fontSize: '.63rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 6 }}>IOC associati</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                {selected.iocs.map(ioc => (
                  <div key={ioc} style={{ fontFamily: 'var(--mono)', fontSize: '.75rem', color: 'var(--accent)', background: 'var(--bg3)', padding: '4px 8px', borderRadius: 'var(--r-xs)' }}>{ioc}</div>
                ))}
              </div>
            </div>
          )}

          {selected.mitre.length > 0 && (
            <div>
              <div style={{ fontSize: '.63rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 6 }}>MITRE ATT&amp;CK</div>
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                {selected.mitre.map(t => (
                  <span key={t} style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', padding: '2px 8px', borderRadius: 'var(--r-xs)', background: 'var(--bg4)', border: '1px solid var(--border2)', color: 'var(--text3)' }}>{t}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
