/**
 * AttackGraph — Cytoscape.js attack graph for a case.
 * Click an edge to show its source (source_ref + source_url).
 * Only edges with source_ref are present (enforced by the backend).
 */
import { useEffect, useRef, useState } from 'react'
import cytoscape from 'cytoscape'
import type { AttackGraph, CytoEdge } from '../types'

interface Props {
  graph: AttackGraph
}

const NODE_COLORS: Record<string, string> = {
  asset: '#1e40af',
  ip: '#dc2626',
  domain: '#d97706',
  url: '#7c3aed',
  urlhaus: '#dc2626',
  kev: '#be123c',
  default: '#475569',
}

export function AttackGraph({ graph }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const cyRef = useRef<cytoscape.Core | null>(null)
  const [selected, setSelected] = useState<CytoEdge['data'] | null>(null)

  useEffect(() => {
    if (!containerRef.current) return

    cyRef.current?.destroy()

    const elements = [
      ...graph.nodes.map(n => ({ data: n.data })),
      ...graph.edges.map(e => ({ data: e.data })),
    ]

    const cy = cytoscape({
      container: containerRef.current,
      elements,
      style: [
        {
          selector: 'node',
          style: {
            label: 'data(label)',
            'font-size': '10px',
            'text-wrap': 'ellipsis',
            'text-max-width': '80px',
            'background-color': (ele: cytoscape.NodeSingular) =>
              NODE_COLORS[ele.data('type')] ?? NODE_COLORS.default,
            color: '#fff',
            'text-valign': 'bottom',
            'text-halign': 'center',
          } as cytoscape.Css.Node,
        },
        {
          selector: 'edge',
          style: {
            width: 2,
            'line-color': '#94a3b8',
            'target-arrow-color': '#94a3b8',
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier',
            label: 'data(label)',
            'font-size': '9px',
            color: '#475569',
          } as cytoscape.Css.Edge,
        },
        {
          selector: 'edge:selected',
          style: { 'line-color': '#2563eb', 'target-arrow-color': '#2563eb', width: 3 },
        },
      ],
      layout: { name: 'cose', animate: false },
    })

    cy.on('tap', 'edge', evt => {
      setSelected(evt.target.data() as CytoEdge['data'])
    })
    cy.on('tap', 'background', () => setSelected(null))

    cyRef.current = cy
    return () => cy.destroy()
  }, [graph])

  return (
    <div data-testid="attack-graph">
      <div ref={containerRef} style={{ width: '100%', height: '420px' }} className="rounded border border-slate-200 bg-white" />

      {selected && (
        <div className="mt-2 rounded border border-blue-200 bg-blue-50 p-3 text-sm" data-testid="edge-detail">
          <div className="font-semibold text-blue-800">Fonte arco selezionato</div>
          <div className="mt-1 text-blue-700">
            <span className="font-mono">{selected.source_ref}</span>
          </div>
          {selected.source_url && (
            <a
              href={selected.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 hover:underline text-xs mt-1 block"
              data-testid="edge-source-url"
            >
              {selected.source_url}
            </a>
          )}
          <div className="text-xs text-blue-500 mt-1">
            Livello finding: {selected.finding_level}
          </div>
        </div>
      )}

      {graph.edges.length === 0 && (
        <p className="text-slate-400 text-sm mt-2" data-testid="graph-empty">
          Nessun arco con fonte. Aggiungi finding con sorgenti verificate.
        </p>
      )}
    </div>
  )
}
