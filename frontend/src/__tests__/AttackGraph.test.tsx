/**
 * AttackGraph component tests.
 * Cytoscape mounts on a real DOM canvas — jsdom doesn't support WebGL/Canvas2D
 * so we mock cytoscape to avoid "Not implemented: HTMLCanvasElement" errors.
 *
 * Key invariant tested here (structural, not visual):
 * - Graph with no edges shows "empty" message
 * - Graph with edges renders the container
 */
import { render, screen } from '@testing-library/react'
import { AttackGraph } from '../exposure/AttackGraph'
import type { AttackGraph as AttackGraphType } from '../types'

// Mock cytoscape so tests don't need a canvas implementation
vi.mock('cytoscape', () => ({
  default: vi.fn(() => ({
    on: vi.fn(),
    destroy: vi.fn(),
  })),
}))

const emptyGraph: AttackGraphType = { nodes: [], edges: [] }

const graphWithEdge: AttackGraphType = {
  nodes: [
    { data: { id: 'asset-a1', label: 'prod-server', type: 'asset' } },
    { data: { id: 'ip-1.2.3.4', label: '1.2.3.4', type: 'ip' } },
  ],
  edges: [
    {
      data: {
        id: 'e1',
        source: 'ip-1.2.3.4',
        target: 'asset-a1',
        label: 'affects',
        source_ref: 'ip:1.2.3.4',
        source_url: 'https://urlhaus.abuse.ch/host/1.2.3.4/',
        finding_level: 'high',
      },
    },
  ],
}

test('shows empty message when no edges', () => {
  render(<AttackGraph graph={emptyGraph} />)
  expect(screen.getByTestId('graph-empty')).toBeInTheDocument()
})

test('renders container when edges present', () => {
  render(<AttackGraph graph={graphWithEdge} />)
  expect(screen.getByTestId('attack-graph')).toBeInTheDocument()
  expect(screen.queryByTestId('graph-empty')).not.toBeInTheDocument()
})

test('every edge in test fixture has source_ref', () => {
  for (const edge of graphWithEdge.edges) {
    expect(edge.data.source_ref).toBeTruthy()
  }
})
