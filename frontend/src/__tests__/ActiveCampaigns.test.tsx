import { render, screen } from '@testing-library/react'
import { ActiveCampaigns } from '../dashboard/ActiveCampaigns'
import type { Campaign } from '../types'

const realCampaign: Campaign = {
  family: 'LockBit',
  observations: 12,
  last_seen: '2026-11-27T10:00:00Z',
  origin: 'intel',
}

const demoCampaign: Campaign = {
  family: 'DemoThreat',
  observations: 7,
  last_seen: '2026-11-26T10:00:00Z',
  origin: 'demo',
}

test('renders campaign name and observation count', () => {
  render(<ActiveCampaigns data={[realCampaign]} />)
  expect(screen.getByText('LockBit')).toBeInTheDocument()
  expect(screen.getByText(/12/)).toBeInTheDocument()
})

test('shows empty state when no campaigns', () => {
  render(<ActiveCampaigns data={[]} />)
  expect(screen.getByText(/Nessuna campagna attiva/)).toBeInTheDocument()
})

test('shows demo badge for demo origin', () => {
  render(<ActiveCampaigns data={[demoCampaign]} />)
  expect(screen.getByTestId('demo-badge')).toBeInTheDocument()
})

test('does NOT show demo badge for intel origin', () => {
  render(<ActiveCampaigns data={[realCampaign]} />)
  expect(screen.queryByTestId('demo-badge')).not.toBeInTheDocument()
})
