import { useNavigate } from 'react-router-dom'
import type { TenantExposureSummary } from '../types'
import { LevelBadge } from '../components/LevelBadge'

const LEVEL_COLOR: Record<string, string> = {
  critical: 'var(--critical)',
  high:     'var(--high)',
  medium:   'var(--medium)',
  low:      'var(--low)',
}

function ScoreBar({ score }: { score: number }) {
  const color = score >= 80 ? 'var(--critical)' : score >= 60 ? 'var(--high)' : score >= 40 ? 'var(--medium)' : 'var(--low)'
  return (
    <div style={{ height: 2, background: 'var(--bg4)', borderRadius: 1, marginTop: 5, overflow: 'hidden', width: '100%', maxWidth: 160 }}>
      <div style={{ height: '100%', width: `${score}%`, background: color, borderRadius: 1, transition: 'width .5s' }} />
    </div>
  )
}

function DomainScore({ label, val }: { label: string; val: number }) {
  const color = val >= 80 ? 'var(--critical)' : val >= 60 ? 'var(--high)' : 'var(--medium)'
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <span style={{ fontFamily: 'var(--mono)', fontSize: '.82rem', fontWeight: 600, color }}>{val}</span>
      <span style={{ fontSize: '.6rem', color: 'var(--text4)', marginTop: 1 }}>{label}</span>
    </div>
  )
}

export function TenantOverview({ data, onSelect }: { data: TenantExposureSummary[]; onSelect?: (t: TenantExposureSummary) => void }) {
  const navigate = useNavigate()

  const withData   = data.filter(d => d.exposure)
  const critical   = withData.filter(d => (d.exposure!.tenant_score ?? 0) >= 80).length
  const high       = withData.filter(d => { const s = d.exposure!.tenant_score ?? 0; return s >= 60 && s < 80 }).length
  const totalAssets = withData.reduce((s, d) => s + (d.exposure?.total_assets ?? 0), 0)
  const avgScore   = withData.length
    ? Math.round(withData.reduce((s, d) => s + (d.exposure?.tenant_score ?? 0), 0) / withData.length)
    : 0

  const stats = [
    { label: 'Clienti monitorati', val: data.length,     color: 'var(--text2)' },
    { label: 'Rischio critico',    val: critical,         color: critical   ? 'var(--critical)' : 'var(--text3)' },
    { label: 'Rischio alto',       val: high,             color: high       ? 'var(--high)'     : 'var(--text3)' },
    { label: 'Asset totali',       val: totalAssets,      color: 'var(--medium)' },
    { label: 'Con analisi',        val: withData.length,  color: 'var(--accent)' },
    { label: 'Score medio',        val: avgScore || '—',  color: avgScore >= 60 ? 'var(--high)' : 'var(--medium)' },
  ]

  const sorted = [...data].sort((a, b) => (b.exposure?.tenant_score ?? -1) - (a.exposure?.tenant_score ?? -1))

  return (
    <div style={{ gridColumn: '1 / -1' }}>
      {/* Summary strip — number + label inline */}
      <div style={{ display: 'flex', borderRadius: 'var(--r-md)', overflow: 'hidden', border: '1px solid var(--border)', borderTopColor: 'rgba(255,255,255,.10)', marginBottom: 14, background: 'var(--bg2)' }}>
        {stats.map((s, i) => (
          <div key={s.label} style={{ flex: 1, padding: '9px 14px', borderRight: i < stats.length - 1 ? '1px solid var(--border)' : 'none', display: 'flex', alignItems: 'baseline', gap: 7 }}>
            <span style={{ fontFamily: 'var(--mono)', fontSize: '1.3rem', fontWeight: 700, color: s.color, lineHeight: 1 }}>{s.val}</span>
            <span style={{ fontSize: '.67rem', color: 'var(--text3)', fontWeight: 400, whiteSpace: 'nowrap' }}>{s.label}</span>
          </div>
        ))}
      </div>

      {/* Client table */}
      <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', overflow: 'hidden' }}>
        {/* Header */}
        <div style={{ display: 'grid', gridTemplateColumns: '2.5fr 90px 100px 60px 60px 60px 80px', background: 'var(--bg3)', borderBottom: '1px solid var(--border)', padding: 0 }}>
          {['Cliente', 'Score', 'Livello', 'Network', 'App', 'Identity', 'Asset'].map(h => (
            <div key={h} style={{ padding: '7px 12px', fontSize: '.68rem', fontWeight: 500, color: 'var(--text3)', whiteSpace: 'nowrap' }}>{h}</div>
          ))}
        </div>

        {/* Rows */}
        {sorted.map((t, idx) => {
          const exp = t.exposure
          const score = exp?.tenant_score ?? null
          const level = exp?.tenant_effective_level ?? null
          const color = level ? (LEVEL_COLOR[level] ?? 'var(--text3)') : 'var(--text4)'
          const ds = exp?.domain_scores ?? {}
          const isLast = idx === sorted.length - 1

          return (
            <div
              key={t.id}
              onClick={() => onSelect ? onSelect(t) : navigate('/exposure')}
              style={{
                display: 'grid',
                gridTemplateColumns: '2.5fr 90px 100px 60px 60px 60px 80px',
                cursor: 'pointer',
                borderBottom: isLast ? 'none' : '1px solid var(--border)',
                position: 'relative',
                transition: 'background var(--t-sm)',
              }}
              onMouseOver={e => (e.currentTarget.style.background = 'rgba(255,255,255,.025)')}
              onMouseOut={e => (e.currentTarget.style.background = 'transparent')}
            >
              {/* Left accent bar */}
              <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 3, background: color, opacity: .8 }} />

              {/* Client name */}
              <div style={{ padding: '12px 14px 12px 16px', minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 2 }}>
                  <span style={{ fontSize: '.86rem', fontWeight: 600, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.name}</span>
                </div>
                {score !== null && <ScoreBar score={score} />}
                {score === null && <span style={{ fontSize: '.69rem', color: 'var(--text4)', fontFamily: 'var(--mono)' }}>Nessuna analisi</span>}
              </div>

              {/* Score */}
              <div style={{ padding: '12px 8px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                {score !== null ? (
                  <>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: '1.15rem', fontWeight: 700, color, lineHeight: 1 }}>{score}</span>
                    <span style={{ fontSize: '.58rem', color: 'var(--text4)', marginTop: 1 }}>/100</span>
                  </>
                ) : (
                  <span style={{ color: 'var(--text4)', fontSize: '.75rem' }}>—</span>
                )}
              </div>

              {/* Level */}
              <div style={{ padding: '12px 8px', display: 'flex', alignItems: 'center' }}>
                {level ? <LevelBadge level={level} /> : <span style={{ color: 'var(--text4)', fontSize: '.75rem' }}>—</span>}
              </div>

              {/* Domain scores */}
              {(['network', 'application', 'identity'] as const).map(d => (
                <div key={d} style={{ padding: '12px 8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {ds[d] != null
                    ? <DomainScore label="" val={ds[d]} />
                    : <span style={{ color: 'var(--text4)', fontSize: '.75rem' }}>—</span>
                  }
                </div>
              ))}

              {/* Assets */}
              <div style={{ padding: '12px 8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ fontFamily: 'var(--mono)', fontSize: '.82rem', color: exp ? 'var(--text2)' : 'var(--text4)' }}>
                  {exp ? exp.total_assets : '—'}
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
