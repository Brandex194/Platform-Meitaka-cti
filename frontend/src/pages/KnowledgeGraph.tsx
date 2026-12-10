import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { GraphNode } from '../types'

const W = 760
const H = 480

function col(x: number, nodes: GraphNode[], color: string) {
  const step = (H - 80) / Math.max(nodes.length - 1, 1)
  return nodes.map((n, i) => ({
    ...n,
    x,
    y: 40 + i * step,
    color,
  }))
}

export function KnowledgeGraph() {
  const { data, isLoading } = useQuery({
    queryKey: ['graph'],
    queryFn: api.graph.data,
    staleTime: 5 * 60_000,
  })

  const empty = !data || data.nodes.length === 0

  if (isLoading) {
    return (
      <div data-testid="graph-page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 'calc(100vh - 100px)', color: 'var(--text3)', fontSize: '.86rem' }}>
        Caricamento grafo…
      </div>
    )
  }

  if (empty) {
    return (
      <div data-testid="graph-page" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 'calc(100vh - 100px)', gap: 10, color: 'var(--text3)' }}>
        <span style={{ fontSize: '2rem' }}>⬡</span>
        <span style={{ fontSize: '.86rem' }}>Nessun dato — avvia i collector per popolare il grafo.</span>
      </div>
    )
  }

  const groups = data.nodes.filter(n => n.type === 'group').sort((a, b) => b.count - a.count).slice(0, 14)
  const sectors = data.nodes.filter(n => n.type === 'sector').sort((a, b) => b.count - a.count).slice(0, 12)
  const iocTypes = data.nodes.filter(n => n.type === 'ioc_type')

  const gNodes = col(140, groups, 'var(--high)')
  const sNodes = col(W - 140, sectors, 'var(--accent)')

  const posMap: Record<string, { x: number; y: number }> = {}
  for (const n of [...gNodes, ...sNodes]) posMap[n.id] = { x: n.x, y: n.y }

  const visibleIds = new Set([...gNodes.map(n => n.id), ...sNodes.map(n => n.id)])
  const edges = data.edges
    .filter(e => visibleIds.has(e.source) && visibleIds.has(e.target))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 60)

  const maxW = Math.max(...edges.map(e => e.weight), 1)

  return (
    <div data-testid="graph-page" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h1 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)' }}>Knowledge Graph</h1>
        <span style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', color: 'var(--text3)' }}>
          {data.nodes.length} nodi · {data.edges.length} relazioni
        </span>
      </div>

      <div className="cti-card" style={{ padding: 0, overflow: 'hidden' }}>
        <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: 'block', background: 'var(--bg2)' }}>
          {/* column labels */}
          <text x={140} y={18} textAnchor="middle" fontSize="11" fill="var(--text3)" fontFamily="var(--mono)">Threat Groups</text>
          <text x={W - 140} y={18} textAnchor="middle" fontSize="11" fill="var(--text3)" fontFamily="var(--mono)">Sectors</text>

          {/* edges */}
          {edges.map((e, i) => {
            const s = posMap[e.source]
            const t = posMap[e.target]
            if (!s || !t) return null
            const opacity = 0.08 + 0.42 * (e.weight / maxW)
            return (
              <line key={i} x1={s.x} y1={s.y} x2={t.x} y2={t.y}
                stroke="var(--accent)" strokeOpacity={opacity} strokeWidth={1} />
            )
          })}

          {/* group nodes */}
          {gNodes.map(n => (
            <g key={n.id}>
              <circle cx={n.x} cy={n.y} r={5} fill={n.color} />
              <text x={n.x - 10} y={n.y + 4} textAnchor="end" fontSize="10" fill="var(--text2)" fontFamily="var(--mono)">{n.label}</text>
            </g>
          ))}

          {/* sector nodes */}
          {sNodes.map(n => (
            <g key={n.id}>
              <circle cx={n.x} cy={n.y} r={5} fill={n.color} />
              <text x={n.x + 10} y={n.y + 4} textAnchor="start" fontSize="10" fill="var(--text2)" fontFamily="var(--mono)">{n.label}</text>
            </g>
          ))}
        </svg>
      </div>

      {iocTypes.length > 0 && (
        <div>
          <div style={{ fontSize: '.63rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 8 }}>IOC types in DB</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {iocTypes.map(t => (
              <div key={t.id} className="cti-card" style={{ padding: '6px 12px', display: 'flex', gap: 8, alignItems: 'center' }}>
                <span style={{ fontSize: '.78rem', color: 'var(--text2)', fontFamily: 'var(--mono)' }}>{t.label}</span>
                <span style={{ fontSize: '.72rem', color: 'var(--accent)', fontFamily: 'var(--mono)' }}>{t.count.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
