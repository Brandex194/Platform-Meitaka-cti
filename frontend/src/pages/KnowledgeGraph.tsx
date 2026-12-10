import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { GraphNode } from '../types'

const W = 760
const H = 480

function col(x: number, nodes: GraphNode[], color: string) {
  const step = (H - 80) / Math.max(nodes.length - 1, 1)
  return nodes.map((n, i) => ({ ...n, x, y: 40 + i * step, color }))
}

// Demo graph shown when API returns no data
const DEMO_NODES: GraphNode[] = [
  { id: 'g-lockbit',   label: 'LockBit 3.0',   type: 'group',    count: 14 },
  { id: 'g-apt28',     label: 'APT28',          type: 'group',    count: 11 },
  { id: 'g-cl0p',      label: 'Cl0p',           type: 'group',    count: 9  },
  { id: 'g-ransomhub', label: 'RansomHub',      type: 'group',    count: 7  },
  { id: 'g-blackcat',  label: 'BlackCat',       type: 'group',    count: 6  },
  { id: 's-finance',   label: 'Finance',        type: 'sector',   count: 8  },
  { id: 's-health',    label: 'Healthcare',     type: 'sector',   count: 6  },
  { id: 's-energy',    label: 'Energy',         type: 'sector',   count: 5  },
  { id: 's-retail',    label: 'Retail',         type: 'sector',   count: 4  },
  { id: 's-mfg',       label: 'Manufacturing',  type: 'sector',   count: 3  },
  { id: 't-ip',        label: 'IP',             type: 'ioc_type', count: 42 },
  { id: 't-domain',    label: 'Domain',         type: 'ioc_type', count: 31 },
  { id: 't-hash',      label: 'File Hash',      type: 'ioc_type', count: 18 },
  { id: 't-url',       label: 'URL',            type: 'ioc_type', count: 12 },
]

const DEMO_EDGES = [
  { source: 'g-lockbit',   target: 's-finance',  weight: 10 },
  { source: 'g-lockbit',   target: 's-health',   weight: 7  },
  { source: 'g-lockbit',   target: 's-mfg',      weight: 5  },
  { source: 'g-apt28',     target: 's-health',   weight: 9  },
  { source: 'g-apt28',     target: 's-energy',   weight: 6  },
  { source: 'g-cl0p',      target: 's-retail',   weight: 8  },
  { source: 'g-cl0p',      target: 's-mfg',      weight: 4  },
  { source: 'g-ransomhub', target: 's-finance',  weight: 5  },
  { source: 'g-ransomhub', target: 's-energy',   weight: 4  },
  { source: 'g-blackcat',  target: 's-finance',  weight: 6  },
  { source: 'g-blackcat',  target: 's-retail',   weight: 3  },
]

// Client sector annotations
const CLIENT_SECTORS: Record<string, string> = {
  Finance: 'Beta Finance',
  Healthcare: 'Gamma Healthcare',
  Energy: 'Delta Energy',
  Retail: 'Epsilon Retail',
  Manufacturing: 'ACME Corp',
}

export function KnowledgeGraph() {
  const { data, isLoading } = useQuery({
    queryKey: ['graph'],
    queryFn: api.graph.data,
    staleTime: 5 * 60_000,
  })

  const isDemo = !isLoading && (!data || data.nodes.length === 0)
  const graphData = isDemo
    ? { nodes: DEMO_NODES, edges: DEMO_EDGES }
    : data!

  if (isLoading) {
    return (
      <div data-testid="graph-page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 'calc(100vh - 100px)', color: 'var(--text3)', fontSize: '.86rem' }}>
        Caricamento grafo…
      </div>
    )
  }

  const groups    = graphData.nodes.filter(n => n.type === 'group').sort((a, b) => b.count - a.count).slice(0, 14)
  const sectors   = graphData.nodes.filter(n => n.type === 'sector').sort((a, b) => b.count - a.count).slice(0, 12)
  const iocTypes  = graphData.nodes.filter(n => n.type === 'ioc_type')

  const gNodes = col(140, groups, 'var(--high)')
  const sNodes = col(W - 140, sectors, 'var(--accent)')

  const posMap: Record<string, { x: number; y: number }> = {}
  for (const n of [...gNodes, ...sNodes]) posMap[n.id] = { x: n.x, y: n.y }

  const visibleIds = new Set([...gNodes.map(n => n.id), ...sNodes.map(n => n.id)])
  const edges = graphData.edges
    .filter(e => visibleIds.has(e.source) && visibleIds.has(e.target))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 60)

  const maxW = Math.max(...edges.map(e => e.weight), 1)

  return (
    <div data-testid="graph-page" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h1 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)' }}>Knowledge Graph</h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {isDemo && <span style={{ fontSize: '.67rem', color: 'var(--medium)', fontFamily: 'var(--mono)', background: 'rgba(234,179,8,.08)', padding: '1px 7px', borderRadius: 3, border: '1px solid rgba(234,179,8,.2)' }}>demo</span>}
          <span style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', color: 'var(--text3)' }}>
            {graphData.nodes.length} nodi · {graphData.edges.length} relazioni
          </span>
        </div>
      </div>

      <div className="cti-card" style={{ padding: 0, overflow: 'hidden' }}>
        <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: 'block', background: 'var(--bg2)' }}>
          <text x={140} y={18} textAnchor="middle" fontSize="11" fill="var(--text3)" fontFamily="var(--mono)">Threat Groups</text>
          <text x={W - 140} y={18} textAnchor="middle" fontSize="11" fill="var(--text3)" fontFamily="var(--mono)">Sectors</text>

          {edges.map((e, i) => {
            const s = posMap[e.source]
            const t = posMap[e.target]
            if (!s || !t) return null
            const opacity = 0.08 + 0.42 * (e.weight / maxW)
            return <line key={i} x1={s.x} y1={s.y} x2={t.x} y2={t.y} stroke="var(--accent)" strokeOpacity={opacity} strokeWidth={1} />
          })}

          {gNodes.map(n => (
            <g key={n.id}>
              <circle cx={n.x} cy={n.y} r={5} fill={n.color} />
              <text x={n.x - 10} y={n.y + 4} textAnchor="end" fontSize="10" fill="var(--text2)" fontFamily="var(--mono)">{n.label}</text>
            </g>
          ))}

          {sNodes.map(n => {
            const client = CLIENT_SECTORS[n.label]
            return (
              <g key={n.id}>
                <circle cx={n.x} cy={n.y} r={5} fill={n.color} />
                <text x={n.x + 10} y={n.y + 4} textAnchor="start" fontSize="10" fill="var(--text2)" fontFamily="var(--mono)">{n.label}</text>
                {client && isDemo && (
                  <text x={n.x + 10} y={n.y + 15} textAnchor="start" fontSize="8" fill="var(--text4)" fontFamily="var(--mono)">{client}</text>
                )}
              </g>
            )
          })}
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
