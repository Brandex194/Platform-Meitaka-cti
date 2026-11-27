import { useState } from 'react'
import { LevelBadge } from '../components/LevelBadge'
import { WhyScore } from './WhyScore'
import type { ExposureResult as ExposureResultType } from '../types'

interface Props {
  result: ExposureResultType
}

export function ExposureResult({ result }: Props) {
  const [openAsset, setOpenAsset] = useState<string | null>(null)
  const [openFinding, setOpenFinding] = useState<string | null>(null)

  return (
    <div data-testid="exposure-result">
      {/* Tenant summary */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="rounded border border-slate-200 p-4">
          <p className="text-xs text-slate-500 uppercase tracking-wide">Punteggio tenant</p>
          <p className="text-3xl font-bold font-mono mt-1">{result.tenant_score.toFixed(2)}</p>
          <div className="mt-1"><LevelBadge level={result.tenant_level} /></div>
        </div>
        <div className="rounded border border-slate-200 p-4">
          <p className="text-xs text-slate-500 uppercase tracking-wide">Livello effettivo</p>
          <div className="mt-3"><LevelBadge level={result.tenant_effective_level} /></div>
        </div>
        <div className="rounded border border-slate-200 p-4">
          <p className="text-xs text-slate-500 uppercase tracking-wide">Asset analizzati</p>
          <p className="text-3xl font-bold font-mono mt-1">{result.total_assets}</p>
        </div>
      </div>

      {/* Domain scores */}
      {Object.keys(result.domain_scores).length > 0 && (
        <div className="mb-6">
          <h3 className="text-sm font-semibold text-slate-600 mb-2">Punteggi per dominio</h3>
          <div className="flex gap-3">
            {Object.entries(result.domain_scores).map(([domain, score]) => (
              <div key={domain} className="rounded bg-slate-100 px-3 py-2 text-sm">
                <span className="text-slate-500 capitalize">{domain}</span>
                {' '}<span className="font-mono font-semibold">{score.toFixed(3)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Asset list */}
      <h3 className="text-sm font-semibold text-slate-600 mb-2">Asset per rischio</h3>
      {result.assets.length === 0 ? (
        <p className="text-slate-400 text-sm">Nessun asset trovato per questo tenant.</p>
      ) : (
        <div className="space-y-2">
          {result.assets.map(asset => (
            <div key={asset.id} className="rounded border border-slate-200" data-testid={`asset-row-${asset.id}`}>
              <button
                className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-slate-50 transition-colors"
                onClick={() => setOpenAsset(openAsset === asset.id ? null : asset.id)}
              >
                <LevelBadge level={asset.level} />
                <span className="font-medium">{asset.name}</span>
                <span className="text-xs text-slate-400 ml-auto font-mono">{asset.score.toFixed(3)}</span>
                <span className="text-xs text-slate-400">{asset.findings.length} finding{asset.findings.length !== 1 ? 's' : ''}</span>
              </button>

              {openAsset === asset.id && (
                <div className="px-4 pb-4 space-y-2 border-t border-slate-100">
                  {asset.findings.length === 0 ? (
                    <p className="text-slate-400 text-xs mt-2">Nessun finding per questo asset.</p>
                  ) : (
                    asset.findings.map(finding => (
                      <div key={finding.id} className="mt-2">
                        <button
                          className="flex items-center gap-2 text-sm hover:text-blue-600"
                          onClick={() => setOpenFinding(openFinding === finding.id ? null : finding.id)}
                          data-testid={`finding-toggle-${finding.id}`}
                        >
                          <LevelBadge level={finding.level} />
                          <span className="text-xs text-slate-500 font-mono">{finding.id.slice(0, 8)}</span>
                          <span className="text-xs text-blue-500">
                            {openFinding === finding.id ? '▲ chiudi why' : '▼ why this score'}
                          </span>
                        </button>

                        {openFinding === finding.id && (
                          <div className="mt-2">
                            <WhyScore why={finding.why} findingId={finding.id} />
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
