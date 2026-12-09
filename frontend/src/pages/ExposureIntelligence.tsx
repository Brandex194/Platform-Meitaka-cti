/**
 * ExposureIntelligence — analyst/tenant_admin can launch analysis;
 * viewer can only see the last completed result.
 */
import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { getRoles } from '../lib/keycloak'
import type { ExposureJob, Tenant } from '../types'
import { ExposureResult } from '../exposure/ExposureResult'

const CAN_ANALYZE_ROLES = ['analyst', 'tenant_admin', 'super_admin']

const STATUS_STYLE: Record<string, { bg: string; color: string }> = {
  queued:    { bg: 'var(--bg4)',             color: 'var(--text3)' },
  running:   { bg: 'rgba(82,182,255,.1)',    color: 'var(--accent)' },
  completed: { bg: 'rgba(34,197,94,.1)',     color: 'var(--ok)' },
  failed:    { bg: 'rgba(244,63,94,.1)',     color: 'var(--critical)' },
}

function StatusBadge({ status }: { status: string }) {
  const s = STATUS_STYLE[status] ?? STATUS_STYLE.queued
  return (
    <span style={{ background: s.bg, color: s.color, fontSize: '.75rem', padding: '2px 10px', borderRadius: 'var(--r-sm)', fontFamily: 'var(--mono)' }} data-testid="job-status">
      {status}
    </span>
  )
}

export function ExposureIntelligence() {
  const roles = getRoles()
  const isSuperAdmin = roles.includes('super_admin')
  const canAnalyze = CAN_ANALYZE_ROLES.some(r => roles.includes(r))

  const [selectedTenant, setSelectedTenant] = useState<string>('')
  const [job, setJob] = useState<ExposureJob | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const { data: tenants } = useQuery<Tenant[]>({
    queryKey: ['tenants'],
    queryFn: api.tenants.list,
    enabled: isSuperAdmin,
  })

  const activeTenant = isSuperAdmin ? selectedTenant : undefined

  // On mount or tenant change: load last result
  useEffect(() => {
    if (isSuperAdmin && !selectedTenant) return
    api.exposure.last(activeTenant)
      .then(j => setJob(j))
      .catch(() => { /* no previous result — fine */ })
  }, [selectedTenant])

  function stopPolling() {
    if (pollRef.current) {
      clearInterval(pollRef.current)
      pollRef.current = null
    }
  }

  function startPolling(jobId: string) {
    stopPolling()
    pollRef.current = setInterval(async () => {
      try {
        const j = await api.exposure.job(jobId)
        setJob(j)
        if (j.status === 'completed' || j.status === 'failed') {
          stopPolling()
        }
      } catch (e) {
        setError(String(e))
        stopPolling()
      }
    }, 2000)
  }

  useEffect(() => () => stopPolling(), [])

  async function handleAnalyze() {
    setError(null)
    setLoading(true)
    try {
      const { job_id } = await api.exposure.analyze(activeTenant)
      setJob({ job_id, tenant_id: activeTenant ?? '', status: 'queued' })
      startPolling(job_id)
    } catch (e) {
      setError(String(e))
    } finally {
      setLoading(false)
    }
  }

  const isRunning = job?.status === 'queued' || job?.status === 'running'

  return (
    <div data-testid="exposure-page">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: isSuperAdmin ? 10 : 20 }}>
        <h1 style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--text)' }}>Exposure Intelligence</h1>
        {canAnalyze && (
          <button
            onClick={handleAnalyze}
            disabled={loading || isRunning || (isSuperAdmin && !selectedTenant)}
            style={{ background: 'var(--accent2)', color: '#000', border: 'none', borderRadius: 'var(--r-xs)', padding: '6px 14px', fontSize: '.82rem', cursor: 'pointer', fontWeight: 600, opacity: (loading || isRunning || (isSuperAdmin && !selectedTenant)) ? .5 : 1 }}
            data-testid="analyze-btn"
          >
            {isRunning ? 'Analisi in corso…' : 'Analyze Exposure'}
          </button>
        )}
      </div>

      {isSuperAdmin && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
          <span style={{ fontSize: '.79rem', color: 'var(--text3)' }}>Tenant:</span>
          <select
            value={selectedTenant}
            onChange={e => { setSelectedTenant(e.target.value); setJob(null) }}
            style={{ background: 'var(--bg3)', border: '1px solid var(--border2)', color: 'var(--text)', borderRadius: 'var(--r-xs)', padding: '4px 10px', fontSize: '.79rem', cursor: 'pointer' }}
          >
            <option value="">— seleziona tenant —</option>
            {(tenants ?? []).map(t => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>
      )}


      {error && (
        <div style={{ background: 'rgba(244,63,94,.08)', border: '1px solid rgba(244,63,94,.2)', color: 'var(--critical)', padding: '10px 14px', borderRadius: 'var(--r-sm)', marginBottom: 14, fontSize: '.82rem' }} data-testid="error-msg">
          {error}
        </div>
      )}

      {job && (
        <div style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 10 }}>
          <StatusBadge status={job.status} />
          {job.status === 'failed' && job.error && (
            <span style={{ fontSize: '.82rem', color: 'var(--critical)' }} data-testid="job-error">{job.error}</span>
          )}
        </div>
      )}

      {!canAnalyze && !job && (
        <p style={{ color: 'var(--text3)', fontSize: '.82rem' }} data-testid="viewer-no-result">
          Nessuna analisi disponibile per questo tenant.
        </p>
      )}

      {job?.status === 'completed' && job.result && (
        <ExposureResult result={job.result} />
      )}
    </div>
  )
}
