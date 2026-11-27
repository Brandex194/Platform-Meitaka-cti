/**
 * WhyScore — per-finding breakdown panel.
 *
 * Every factor must carry at least one source; we display it as a clickable
 * link. If a source is missing we render a warning (should never happen in
 * production — the backend raises on empty sources).
 */
import type { WhyScore as WhyScoreType } from '../types'

interface Props {
  why: WhyScoreType
  findingId: string
}

const FACTOR_LABELS: Record<string, string> = {
  severity: 'Severity',
  confidence: 'Confidence',
  recency: 'Recency',
  reachability: 'Reachability',
  likelihood: 'Likelihood',
  criticality: 'Criticality',
}

function SourceLink({ src }: { src: { type: string; id?: string; url?: string } | null }) {
  if (!src) {
    return (
      <span className="text-amber-600 text-xs font-medium" data-testid="missing-source-warning">
        ⚠ Nessuna fonte
      </span>
    )
  }
  const label = src.id ? `${src.type}:${src.id}` : src.type
  if (src.url) {
    return (
      <a
        href={src.url}
        target="_blank"
        rel="noopener noreferrer"
        className="text-blue-600 hover:underline text-xs"
        data-testid="source-link"
      >
        {label}
      </a>
    )
  }
  return <span className="text-slate-500 text-xs">{label}</span>
}

export function WhyScore({ why, findingId }: Props) {
  const primarySource = why.sources?.[0] ?? null

  return (
    <div className="rounded border border-slate-200 bg-slate-50 p-3 text-sm" data-testid={`why-${findingId}`}>
      <div className="font-semibold text-slate-700 mb-2 flex items-center gap-2">
        Perché questo punteggio
        <span className="text-xs text-slate-400 font-normal">regola v{why.rule_version}</span>
      </div>

      {/* Scoring factors */}
      <table className="w-full text-xs mb-3">
        <tbody>
          {Object.entries(why.factors ?? {}).map(([key, val]) => (
            <tr key={key} className="border-b border-slate-100 last:border-0">
              <td className="py-1 pr-2 text-slate-500">{FACTOR_LABELS[key] ?? key}</td>
              <td className="py-1 pr-2 font-mono">{typeof val === 'number' ? val.toFixed(3) : String(val)}</td>
              <td className="py-1">
                <SourceLink src={primarySource} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* KEV / EPSS inputs */}
      <div className="flex flex-wrap gap-2 mb-2">
        {why.inputs?.is_kev && (
          <span className="rounded bg-red-100 text-red-700 px-2 py-0.5 text-xs font-semibold" data-testid="kev-input">
            KEV
          </span>
        )}
        {typeof why.inputs?.epss === 'number' && (
          <span className="rounded bg-orange-100 text-orange-700 px-2 py-0.5 text-xs" data-testid="epss-input">
            EPSS {(why.inputs.epss * 100).toFixed(1)}%
          </span>
        )}
        {why.inputs?.cve_id && (
          <span className="rounded bg-slate-100 text-slate-600 px-2 py-0.5 text-xs font-mono" data-testid="cve-input">
            {String(why.inputs.cve_id)}
          </span>
        )}
      </div>

      {/* Floor */}
      {why.floor_applied && (
        <div className="text-xs text-amber-700 bg-amber-50 rounded px-2 py-1" data-testid="floor-applied">
          Floor applicato: <strong>{why.floor_applied}</strong>
        </div>
      )}

      {/* All sources */}
      {why.sources?.length > 0 && (
        <div className="mt-2 text-xs text-slate-500">
          Fonti:{' '}
          {why.sources.map((s, i) => (
            <span key={i}>
              <SourceLink src={s} />
              {i < why.sources.length - 1 && ', '}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
