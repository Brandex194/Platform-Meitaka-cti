import type { CriticalCve } from '../types'
import { Card } from '../components/Card'

export function CriticalCVEs({ data }: { data: CriticalCve[] }) {
  return (
    <Card title="CVE critiche" data-testid="card-cves">
      {data.length === 0 ? (
        <p className="text-sm text-slate-400">Nessuna CVE critica</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {data.map(cve => (
            <li key={cve.cve_id} className="flex items-center justify-between py-2.5 text-sm">
              <div className="flex items-center gap-2">
                <a
                  href={cve.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono font-medium text-brand-700 hover:underline"
                >
                  {cve.cve_id}
                </a>
                {cve.in_kev && (
                  <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
                    KEV
                  </span>
                )}
                {cve.known_ransomware_campaign_use === 'Known' && (
                  <span className="rounded-full bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-700">
                    Ransomware
                  </span>
                )}
              </div>
              <div className="flex items-center gap-4 text-slate-500">
                {cve.cvss_base_score != null && (
                  <span>CVSS <strong className="text-slate-700">{cve.cvss_base_score.toFixed(1)}</strong></span>
                )}
                {cve.epss != null && (
                  <span>EPSS <strong className="text-slate-700">{(cve.epss * 100).toFixed(0)}%</strong></span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
