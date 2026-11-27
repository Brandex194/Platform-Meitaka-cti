import { render, screen } from '@testing-library/react'
import { CriticalCVEs } from '../dashboard/CriticalCVEs'
import type { CriticalCve } from '../types'

const kevCve: CriticalCve = {
  cve_id: 'CVE-2021-44228',
  cvss_base_score: 10.0,
  epss: 0.97,
  in_kev: true,
  known_ransomware_campaign_use: 'Known',
  source_url: 'https://nvd.nist.gov/vuln/detail/CVE-2021-44228',
  retrieved_at: '2026-11-27T00:00:00Z',
}

const epssOnlyCve: CriticalCve = {
  cve_id: 'CVE-2024-0001',
  cvss_base_score: 8.1,
  epss: 0.75,
  in_kev: false,
  known_ransomware_campaign_use: null,
  source_url: 'https://nvd.nist.gov/vuln/detail/CVE-2024-0001',
  retrieved_at: '2026-11-27T00:00:00Z',
}

test('renders CVE id as link', () => {
  render(<CriticalCVEs data={[kevCve]} />)
  const link = screen.getByRole('link', { name: /CVE-2021-44228/ })
  expect(link).toBeInTheDocument()
  expect(link).toHaveAttribute('href', kevCve.source_url)
})

test('shows KEV badge when in_kev is true', () => {
  render(<CriticalCVEs data={[kevCve]} />)
  expect(screen.getByText('KEV')).toBeInTheDocument()
})

test('does not show KEV badge for EPSS-only CVE', () => {
  render(<CriticalCVEs data={[epssOnlyCve]} />)
  expect(screen.queryByText('KEV')).not.toBeInTheDocument()
})

test('shows ransomware badge', () => {
  render(<CriticalCVEs data={[kevCve]} />)
  expect(screen.getByText('Ransomware')).toBeInTheDocument()
})

test('shows EPSS percentage', () => {
  render(<CriticalCVEs data={[kevCve]} />)
  expect(screen.getByText(/97%/)).toBeInTheDocument()
})

test('shows empty state', () => {
  render(<CriticalCVEs data={[]} />)
  expect(screen.getByText(/Nessuna CVE critica/)).toBeInTheDocument()
})
