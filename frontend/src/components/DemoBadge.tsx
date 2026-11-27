interface DemoBadgeProps {
  origin?: string | null
}

export function DemoBadge({ origin }: DemoBadgeProps) {
  if (origin !== 'demo') return null
  return (
    <span
      data-testid="demo-badge"
      className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700"
    >
      Dati dimostrativi
    </span>
  )
}
