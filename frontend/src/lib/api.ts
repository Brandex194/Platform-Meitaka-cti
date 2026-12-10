import { ensureToken } from './keycloak'
import type { Alert, Asset, AttackGraph, Case, CollectorInfo, DashboardSummary, ExposureJob, GraphData, IntelReport, QuickReportData, ScoreRule, Tenant, ThreatActor } from '../types'

const BASE = '/api/v1'

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await ensureToken()
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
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
  attack: {
    techniques: () => apiFetch<{ tactics: { id: string; label: string; techniques: { id: string; name: string }[] }[]; total: number }>('/attack/techniques'),
    coverage: () => apiFetch<Record<string, number>>('/attack/coverage'),
  },
  arsenal: {
    malware: (limit = 50) => apiFetch<{ name: string; victim_count: number; sectors: string[] | null; first_seen: string | null; last_seen: string | null }[]>(`/arsenal/malware?limit=${limit}`),
    stats: () => apiFetch<{ families: number; total_victims: number; sectors_hit: number; latest_post: string | null }>('/arsenal/stats'),
  },
  sightings: {
    list: (limit = 100, ioc_type?: string) => apiFetch<{ id: string; ioc_type: string; value: string; source: string | null; confidence: number | null; retrieved_at: string }[]>(
      `/sightings?limit=${limit}${ioc_type ? `&ioc_type=${ioc_type}` : ''}`
    ),
    stats: () => apiFetch<{ total: number; sources: number; ioc_types: number; last_24h: number; last_7d: number }>('/sightings/stats'),
  },
  actors: {
    list: (limit = 100) => apiFetch<ThreatActor[]>(`/actors?limit=${limit}`),
  },
  intelReports: {
    list: () => apiFetch<IntelReport[]>('/intel-reports'),
  },
  graph: {
    data: () => apiFetch<GraphData>('/graph'),
  },
  victimology: {
    sectors: () => apiFetch<{ sector: string; count: number; groups: number; latest: string | null }[]>('/victimology/sectors'),
    victims: (limit = 100, sector?: string, group?: string) => apiFetch<{ victim_name: string | null; victim_sector: string | null; group_name: string | null; published_at: string | null; source_url: string }[]>(
      `/victimology/victims?limit=${limit}${sector ? `&sector=${encodeURIComponent(sector)}` : ''}${group ? `&group=${encodeURIComponent(group)}` : ''}`
    ),
    groups: () => apiFetch<{ group_name: string; victim_sector: string; count: number }[]>('/victimology/groups'),
  },
}
