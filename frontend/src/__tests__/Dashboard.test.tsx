/**
 * Dashboard integration: renders all four blocks with mocked API data.
 * Uses msw to intercept /api/v1/dashboard/summary.
 */
import { render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { Dashboard } from '../pages/Dashboard'
import type { DashboardSummary } from '../types'

const mockSummary: DashboardSummary = {
  active_campaigns: [
    { family: 'LockBit', observations: 8, last_seen: '2026-11-27T00:00:00Z', origin: 'intel' },
    { family: 'DemoGroup', observations: 5, last_seen: '2026-11-26T00:00:00Z', origin: 'demo' },
  ],
  critical_cves: [
    {
      cve_id: 'CVE-2021-44228',
      cvss_base_score: 10.0,
      epss: 0.97,
      in_kev: true,
      known_ransomware_campaign_use: 'Known',
      source_url: 'https://nvd.nist.gov/vuln/detail/CVE-2021-44228',
      retrieved_at: '2026-11-27T00:00:00Z',
    },
  ],
  risk_clients: [
    { id: 'a1', name: 'prod-server', reachability: 'internet_facing',
      criticality: 4, score: 0.75, level: 'critical', computed_at: null },
  ],
  ioc_matches: [
    { id: 'f1', asset_id: 'a1', asset_name: 'prod-server',
      sources: [{ type: 'urlhaus', id: 'ioc-1', url: 'https://urlhaus.abuse.ch' }],
      level: 'high', created_at: '2026-11-27T08:00:00Z' },
  ],
}

const server = setupServer(
  http.get('/api/v1/dashboard/summary', () => HttpResponse.json(mockSummary)),
)

beforeAll(() => server.listen())
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

function renderDashboard() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

test('renders all four blocks after data loads', async () => {
  renderDashboard()
  await waitFor(() => expect(screen.getByTestId('dashboard')).toBeInTheDocument())
  expect(screen.getByTestId('card-campaigns')).toBeInTheDocument()
  expect(screen.getByTestId('card-cves')).toBeInTheDocument()
  expect(screen.getByTestId('card-risk-clients')).toBeInTheDocument()
  expect(screen.getByTestId('card-ioc-matches')).toBeInTheDocument()
})

test('demo badge appears on demo campaign, not on intel campaign', async () => {
  renderDashboard()
  await waitFor(() => screen.getByText('LockBit'))
  const badges = screen.getAllByTestId('demo-badge')
  expect(badges).toHaveLength(1) // only DemoGroup
})

test('KEV badge appears on CVE-2021-44228', async () => {
  renderDashboard()
  await waitFor(() => screen.getByText('CVE-2021-44228'))
  expect(screen.getByText('KEV')).toBeInTheDocument()
})

test('dashboard shows error state when API fails', async () => {
  server.use(http.get('/api/v1/dashboard/summary', () => HttpResponse.error()))
  renderDashboard()
  await waitFor(() => screen.getByText(/Errore nel caricamento/))
})
