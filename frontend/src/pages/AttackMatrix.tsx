import type { ReactElement } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'

export function AttackMatrix() {
  const { data, isLoading } = useQuery({ queryKey: ['attack-techniques'], queryFn: api.attack.techniques })
  const { data: coverage } = useQuery({ queryKey: ['attack-coverage'], queryFn: api.attack.coverage })

  if (isLoading) return <div style={{ color: 'var(--text3)', padding: 24, fontFamily: 'var(--mono)', fontSize: '.82rem' }}>Caricamento matrice…</div>
  if (!data) return null

  const tacticCount = data.tactics.length

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <div>
          <div style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text)' }}>ATT&amp;CK Matrix</div>
          <div style={{ fontSize: '.72rem', color: 'var(--text3)', marginTop: 2 }}>
            {data.total} tecniche · {tacticCount} tattiche · MITRE ATT&amp;CK Enterprise
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: '.71rem', color: 'var(--text3)' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <span style={{ width: 10, height: 10, background: 'rgba(245,158,11,.35)', borderRadius: 2, display: 'inline-block' }} />
            Osservata
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <span style={{ width: 10, height: 10, background: 'rgba(249,115,22,.5)', borderRadius: 2, display: 'inline-block' }} />
            Frequente
          </span>
        </div>
      </div>

      {/* Matrix grid */}
      <div style={{ overflowX: 'auto', overflowY: 'auto', maxHeight: 'calc(100vh - 160px)' }}>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${tacticCount}, minmax(140px, 1fr))`, gap: 2, minWidth: tacticCount * 148 }}>
          {/* Tactic headers */}
          {data.tactics.map(tac => (
            <div key={tac.id} style={{
              background: 'var(--bg3)',
              borderRadius: 'var(--r-sm) var(--r-sm) 0 0',
              padding: '7px 10px',
              fontSize: '.68rem',
              fontWeight: 600,
              color: 'var(--accent)',
              letterSpacing: '.01em',
              border: '1px solid var(--border)',
              borderBottom: 'none',
              textAlign: 'center',
            }}>
              {tac.label}
              <div style={{ fontSize: '.6rem', color: 'var(--text4)', fontWeight: 400, marginTop: 1 }}>
                {tac.techniques.length} tecniche
              </div>
            </div>
          ))}

          {/* Technique cells — render row by row */}
          {(() => {
            const maxRows = Math.max(...data.tactics.map(t => t.techniques.length))
            const cells: ReactElement[] = []
            for (let row = 0; row < maxRows; row++) {
              data.tactics.forEach((tac, col) => {
                const tech = tac.techniques[row]
                const hits = tech && coverage ? (coverage[tech.id] ?? 0) : 0
                const bg = hits > 5 ? 'rgba(249,115,22,.35)' : hits > 0 ? 'rgba(245,158,11,.22)' : 'var(--bg2)'
                const border = hits > 0 ? 'rgba(245,158,11,.2)' : 'var(--border)'
                cells.push(
                  <div key={`${row}-${col}`} style={{
                    background: bg,
                    border: `1px solid ${border}`,
                    padding: '5px 8px',
                    fontSize: '.63rem',
                    color: tech ? (hits > 0 ? 'var(--text)' : 'var(--text3)') : 'transparent',
                    minHeight: 44,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'flex-start',
                    gap: 2,
                    cursor: tech ? 'pointer' : 'default',
                    transition: 'background var(--t-sm)',
                  }}
                  title={tech ? `${tech.id}: ${tech.name}${hits ? ` · ${hits} sightings` : ''}` : ''}
                  onMouseOver={e => { if (tech) e.currentTarget.style.background = hits > 0 ? 'rgba(249,115,22,.45)' : 'rgba(255,255,255,.04)' }}
                  onMouseOut={e => { e.currentTarget.style.background = bg }}
                  >
                    {tech && (
                      <>
                        <span style={{ fontFamily: 'var(--mono)', fontSize: '.58rem', color: 'var(--text4)' }}>{tech.id}</span>
                        <span style={{ lineHeight: 1.3 }}>{tech.name}</span>
                      </>
                    )}
                  </div>
                )
              })
            }
            return cells
          })()}
        </div>
      </div>
    </div>
  )
}
