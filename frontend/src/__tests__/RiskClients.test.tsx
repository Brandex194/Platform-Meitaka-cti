import { render, screen } from '@testing-library/react'
import { RiskClients } from '../dashboard/RiskClients'
import type { RiskClient } from '../types'

const criticalAsset: RiskClient = {
  id: 'aaaa-1111',
  name: 'web-prod-01',
  reachability: 'internet_facing',
  criticality: 5,
  score: 0.82,
  level: 'critical',
  computed_at: '2026-11-27T10:00:00Z',
}

const lowAsset: RiskClient = {
  id: 'bbbb-2222',
  name: 'internal-db',
  reachability: 'internal',
  criticality: 2,
  score: 0.1,
  level: 'low',
  computed_at: null,
}

test('renders asset name', () => {
  render(<RiskClients data={[criticalAsset]} />)
  expect(screen.getByText('web-prod-01')).toBeInTheDocument()
})

test('shows critical level badge', () => {
  render(<RiskClients data={[criticalAsset]} />)
  expect(screen.getByText('critical')).toBeInTheDocument()
})

test('detail link points to score endpoint', () => {
  render(<RiskClients data={[criticalAsset]} />)
  const link = screen.getByRole('link', { name: /Dettaglio/ })
  expect(link).toHaveAttribute('href', `/api/v1/assets/${criticalAsset.id}/score`)
})

test('shows empty state', () => {
  render(<RiskClients data={[]} />)
  expect(screen.getByText(/Nessun asset a rischio/)).toBeInTheDocument()
})

test('renders multiple assets', () => {
  render(<RiskClients data={[criticalAsset, lowAsset]} />)
  expect(screen.getByText('web-prod-01')).toBeInTheDocument()
  expect(screen.getByText('internal-db')).toBeInTheDocument()
})
