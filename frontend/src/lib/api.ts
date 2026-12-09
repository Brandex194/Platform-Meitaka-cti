import { getToken } from './keycloak'
import type { Alert, Asset, AttackGraph, Case, CollectorInfo, DashboardSummary, ExposureJob, QuickReportData, ScoreRule, Tenant } from '../types'

const BASE = '/api/v1'

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getToken()}`,
      ...(init?.headers ?? {}),
    },
  })
  if (!res.ok) {
    const body = await res.text()
    throw new Error(`API ${res.status}: ${body}`)
  }
  return res.json() as Promise<T>
}

export const api = {
  dashboard: {
    summary: () => apiFetch<DashboardSummary>('/dashboard/summary'),
  },
  assets: {
    list: () => apiFetch<Asset[]>('/assets'),
    score: (id: string) => apiFetch<{ score: number; level: string; why: unknown[] }>(`/assets/${id}/score`),
  },
  tenants: {
    list: () => apiFetch<Tenant[]>('/tenants'),
    create: (body: { name: string; sector?: string }) =>
      apiFetch<Tenant>('/tenants', { method: 'POST', body: JSON.stringify(body) }),
  },
  collectors: {
    list: () => apiFetch<CollectorInfo[]>('/collectors'),
    setKey: (name: string, keyName: string, value: string) =>
      apiFetch(`/collectors/${name}/key`, {
        method: 'PUT',
        body: JSON.stringify({ key_name: keyName, value }),
      }),
  },
  alerts: {
    list: () => apiFetch<Alert[]>('/alerts'),
  },
  scoreRules: {
    active: () => apiFetch<ScoreRule>('/score-rules/active'),
    update: (params: Record<string, number>, reason: string) =>
      apiFetch<ScoreRule>('/score-rules', { method: 'PUT', body: JSON.stringify({ params, reason }) }),
  },
  cases: {
    list: (status?: string) => apiFetch<Case[]>(`/cases${status ? `?status=${status}` : ''}`),
    get: (id: string) => apiFetch<Case>(`/cases/${id}`),
    create: (body: Partial<Case>) => apiFetch<Case>('/cases', { method: 'POST', body: JSON.stringify(body) }),
    update: (id: string, body: Partial<Case>) =>
      apiFetch<Case>(`/cases/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    graph: (id: string) => apiFetch<AttackGraph>(`/cases/${id}/graph`),
    addNote: (id: string, text: string) =>
      apiFetch(`/cases/${id}/notes`, { method: 'POST', body: JSON.stringify({ body: text }) }),
    addFinding: (caseId: string, findingId: string) =>
      apiFetch(`/cases/${caseId}/findings/${findingId}`, { method: 'POST' }),
  },
  exposure: {
    analyze: (tenantId?: string) => apiFetch<{ job_id: string; status: string }>(
      `/exposure/analyze${tenantId ? `?tenant_id=${tenantId}` : ''}`, { method: 'POST' }
    ),
    job: (jobId: string) => apiFetch<ExposureJob>(`/exposure/jobs/${jobId}`),
    last: (tenantId?: string) => apiFetch<ExposureJob>(
      `/exposure/last${tenantId ? `?tenant_id=${tenantId}` : ''}`
    ),
    allTenants: () => apiFetch<import('../types').TenantExposureSummary[]>('/exposure/tenants-overview'),
  },
  reports: {
    quick: (tenantId?: string) => apiFetch<QuickReportData>(
      `/reports/quick${tenantId ? `?tenant_id=${tenantId}` : ''}`
    ),
  },
}
