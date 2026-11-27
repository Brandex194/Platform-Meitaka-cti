/**
 * ExposureIntelligence page tests.
 * Uses msw to mock /api/v1/exposure/* endpoints.
 */
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { ExposureIntelligence } from '../pages/ExposureIntelligence'
import * as kc from '../lib/keycloak'
import type { ExposureJob } from '../types'

// ----- MSW handlers -----

const completedJob: ExposureJob = {
  job_id: 'job-123',
  tenant_id: 'tid-1',
  status: 'completed',
  result: {
    tenant_id: 'tid-1',
    tenant_score: 0.65,
    tenant_level: 'high',
    tenant_effective_level: 'high',
    domain_scores: { infrastructure: 0.65 },
    total_assets: 1,
    assets: [
      {
        id: 'a1',
        name: 'prod-server',
        reachability: 'internet_facing',
        criticality: 4,
        score: 0.65,
        level: 'high',
        findings: [],
      },
    ],
  },
}

const server = setupServer(
  http.get('/api/v1/exposure/last', () => HttpResponse.json(completedJob)),
  http.post('/api/v1/exposure/analyze', () =>
    HttpResponse.json({ job_id: 'job-new', status: 'queued' }, { status: 202 }),
  ),
  http.get('/api/v1/exposure/jobs/job-new', () =>
    HttpResponse.json({ job_id: 'job-new', tenant_id: 'tid-1', status: 'completed', result: completedJob.result }),
  ),
)

beforeAll(() => server.listen())
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

function renderPage() {
  return render(
    <MemoryRouter>
      <ExposureIntelligence />
    </MemoryRouter>,
  )
}

// ----- Tests -----

test('analyst sees Analyze Exposure button', () => {
  vi.spyOn(kc, 'getRoles').mockReturnValue(['analyst'])
  renderPage()
  expect(screen.getByTestId('analyze-btn')).toBeInTheDocument()
})

test('viewer does NOT see Analyze Exposure button', () => {
  vi.spyOn(kc, 'getRoles').mockReturnValue(['viewer'])
  renderPage()
  expect(screen.queryByTestId('analyze-btn')).not.toBeInTheDocument()
})

test('loads last result on mount', async () => {
  vi.spyOn(kc, 'getRoles').mockReturnValue(['analyst'])
  renderPage()
  await waitFor(() => screen.getByTestId('exposure-result'))
  expect(screen.getByText('prod-server')).toBeInTheDocument()
})

test('shows queued status after clicking Analyze', async () => {
  vi.spyOn(kc, 'getRoles').mockReturnValue(['analyst'])
  renderPage()
  fireEvent.click(await screen.findByTestId('analyze-btn'))
  await waitFor(() => expect(screen.getByTestId('job-status')).toHaveTextContent('queued'))
})

test('shows error message on API failure', async () => {
  server.use(http.post('/api/v1/exposure/analyze', () => HttpResponse.error()))
  vi.spyOn(kc, 'getRoles').mockReturnValue(['analyst'])
  renderPage()
  fireEvent.click(await screen.findByTestId('analyze-btn'))
  await waitFor(() => screen.getByTestId('error-msg'))
})

test('viewer sees last result without button', async () => {
  vi.spyOn(kc, 'getRoles').mockReturnValue(['viewer'])
  renderPage()
  await waitFor(() => screen.getByTestId('exposure-result'))
  expect(screen.queryByTestId('analyze-btn')).not.toBeInTheDocument()
})
