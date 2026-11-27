import type { Level } from '../types'

const STYLES: Record<string, string> = {
  critical: 'bg-red-100 text-red-800 border-red-200',
  high:     'bg-orange-100 text-orange-800 border-orange-200',
  medium:   'bg-yellow-100 text-yellow-800 border-yellow-200',
  low:      'bg-slate-100 text-slate-700 border-slate-200',
}

export function LevelBadge({ level }: { level: Level | string | null }) {
  const l = level ?? 'low'
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold uppercase ${STYLES[l] ?? STYLES.low}`}>
      {l}
    </span>
  )
}
