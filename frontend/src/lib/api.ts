import { getToken } from './keycloak'
import type { AttackGraph, Case, DashboardSummary, ExposureJob } from '../types'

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
    score: (id: string) => apiFetch<{ score: number; level: string; why: unknown[] }>(`/assets/${id}/score`),
  },
  collectors: {
    setKey: (name: string, keyName: string, value: string) =>
      apiFetch(`/collectors/${name}/key`, {
        method: 'POST',
        body: JSON.stringify({ key_name: keyName, value }),
      }),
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
    analyze: () => apiFetch<{ job_id: string; status: string }>('/exposure/analyze', { method: 'POST' }),
    job: (jobId: string) => apiFetch<ExposureJob>(`/exposure/jobs/${jobId}`),
    last: () => apiFetch<ExposureJob>('/exposure/last'),
  },
}
