import type { Level } from '../types'

const CLS: Record<string, string> = {
  critical: 'badge badge-critical',
  high:     'badge badge-high',
  medium:   'badge badge-medium',
  low:      'badge badge-low',
}

export function LevelBadge({ level }: { level: Level | string | null }) {
  const l = level ?? 'low'
  return (
    <span className={CLS[l] ?? CLS.low}>{l}</span>
  )
}
