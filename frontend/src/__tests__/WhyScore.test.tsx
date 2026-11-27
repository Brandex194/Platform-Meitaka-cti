/**
 * WhyScore component tests.
 * Key invariant: every rendered factor row must have a source (link or warning).
 */
import { render, screen } from '@testing-library/react'
import { WhyScore } from '../exposure/WhyScore'
import type { WhyScore as WhyScoreType } from '../types'

const baseWhy: WhyScoreType = {
  factors: { severity: 0.9, confidence: 0.8, recency: 0.95 },
  inputs: { is_kev: true, epss: 0.97, cve_id: 'CVE-2021-44228' },
  floor_applied: 'kev_ransomware_internet',
  rule_version: 1,
  sources: [{ type: 'kev', id: 'CVE-2021-44228', url: 'https://cisa.gov/kev' }],
}

test('renders KEV input badge', () => {
  render(<WhyScore why={baseWhy} findingId="f1" />)
  expect(screen.getByTestId('kev-input')).toBeInTheDocument()
})

test('renders EPSS percentage', () => {
  render(<WhyScore why={baseWhy} findingId="f1" />)
  expect(screen.getByTestId('epss-input')).toHaveTextContent('97.0%')
})

test('renders CVE id', () => {
  render(<WhyScore why={baseWhy} findingId="f1" />)
  expect(screen.getByTestId('cve-input')).toHaveTextContent('CVE-2021-44228')
})

test('renders floor_applied', () => {
  render(<WhyScore why={baseWhy} findingId="f1" />)
  expect(screen.getByTestId('floor-applied')).toHaveTextContent('kev_ransomware_internet')
})

test('source link is clickable', () => {
  render(<WhyScore why={baseWhy} findingId="f1" />)
  const links = screen.getAllByTestId('source-link')
  expect(links.length).toBeGreaterThan(0)
  expect(links[0]).toHaveAttribute('href', 'https://cisa.gov/kev')
})

test('every factor row has at least one source or warning', () => {
  render(<WhyScore why={baseWhy} findingId="f1" />)
  const factorCount = Object.keys(baseWhy.factors).length
  const sources = screen.queryAllByTestId('source-link')
  const warnings = screen.queryAllByTestId('missing-source-warning')
  expect(sources.length + warnings.length).toBeGreaterThanOrEqual(factorCount)
})

test('shows missing-source warning when sources array is empty', () => {
  const noSource: WhyScoreType = { ...baseWhy, sources: [] }
  render(<WhyScore why={noSource} findingId="f2" />)
  // With empty sources, every factor row should show the warning
  const warnings = screen.queryAllByTestId('missing-source-warning')
  expect(warnings.length).toBeGreaterThan(0)
})

test('rule version is displayed', () => {
  render(<WhyScore why={baseWhy} findingId="f1" />)
  expect(screen.getByText(/regola v1/)).toBeInTheDocument()
})
