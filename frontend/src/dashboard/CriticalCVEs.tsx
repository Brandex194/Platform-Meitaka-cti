import type { CriticalCve } from '../types'
import { Card } from '../components/Card'

export function CriticalCVEs({ data }: { data: CriticalCve[] }) {
  return (
    <Card title="CVE critiche" data-testid="card-cves">
      {data.length === 0 ? (
        <p style={{ fontSize: '.81rem', color: 'var(--text3)' }}>Nessuna CVE critica</p>
      ) : (
        <ul>
          {data.map(cve => (
            <li key={cve.cve_id} className="cti-row">
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 7 }}>
                <a href={cve.source_url} target="_blank" rel="noopener noreferrer"
                  style={{ fontFamily: 'var(--mono)', fontWeight: 600, color: 'var(--accent)', fontSize: '.8rem', textDecoration: 'none' }}>
                  {cve.cve_id}
                </a>
                {cve.in_kev && <span className="badge badge-critical" style={{ fontWeight: 700 }}>KEV</span>}
              </div>
              <div style={{ display: 'flex', gap: 12, fontSize: '.78rem', color: 'var(--text3)' }}>
                {cve.cvss_base_score != null && (
                  <span>CVSS <strong style={{ color: 'var(--text2)', fontFamily: 'var(--mono)' }}>{cve.cvss_base_score.toFixed(1)}</strong></span>
                )}
                {cve.epss != null && (
                  <span>EPSS <strong style={{ color: 'var(--text2)', fontFamily: 'var(--mono)' }}>{(cve.epss * 100).toFixed(0)}%</strong></span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
