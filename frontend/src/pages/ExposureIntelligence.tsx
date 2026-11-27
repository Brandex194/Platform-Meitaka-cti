/**
 * ExposureIntelligence — analyst/tenant_admin can launch analysis;
 * viewer can only see the last completed result.
 */
import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'
import { getRoles } from '../lib/keycloak'
import type { ExposureJob } from '../types'
import { ExposureResult } from '../exposure/ExposureResult'

const CAN_ANALYZE_ROLES = ['analyst', 'tenant_admin', 'super_admin']

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    queued: 'bg-slate-100 text-slate-600',
    running: 'bg-blue-100 text-blue-700 animate-pulse',
    completed: 'bg-green-100 text-green-700',
    failed: 'bg-red-100 text-red-700',
  }
  return (
    <span className={`inline-block rounded px-2 py-0.5 text-xs font-semibold ${colors[status] ?? ''}`} data-testid="job-status">
      {status}
    </span>
  )
}

export function ExposureIntelligence() {
  const roles = getRoles()
  const canAnalyze = CAN_ANALYZE_ROLES.some(r => roles.includes(r))

  const [job, setJob] = useState<ExposureJob | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // On mount: load last result for viewers (or as initial state for analysts)
  useEffect(() => {
    api.exposure.last()
      .then(j => setJob(j))
      .catch(() => { /* no previous result — fine */ })
  }, [])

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
      const { job_id } = await api.exposure.analyze()
      setJob({ job_id, tenant_id: '', status: 'queued' })
      startPolling(job_id)
    } catch (e) {
      setError(String(e))
    } finally {
      setLoading(false)
    }
  }

  const isRunning = job?.status === 'queued' || job?.status === 'running'

  return (
    <div className="p-6 max-w-5xl mx-auto" data-testid="exposure-page">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold text-slate-800">Exposure Intelligence</h1>
        {canAnalyze && (
          <button
            onClick={handleAnalyze}
            disabled={loading || isRunning}
            className="rounded bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-4 py-2 text-sm font-medium transition-colors"
            data-testid="analyze-btn"
          >
            {isRunning ? 'Analisi in corso…' : 'Analyze Exposure'}
          </button>
        )}
      </div>

      {error && (
        <div className="rounded bg-red-50 border border-red-200 text-red-700 px-4 py-3 mb-4 text-sm" data-testid="error-msg">
          {error}
        </div>
      )}

      {job && (
        <div className="mb-4 flex items-center gap-3">
          <StatusBadge status={job.status} />
          {job.status === 'failed' && job.error && (
            <span className="text-sm text-red-600" data-testid="job-error">{job.error}</span>
          )}
        </div>
      )}

      {!canAnalyze && !job && (
        <p className="text-slate-400 text-sm" data-testid="viewer-no-result">
          Nessuna analisi disponibile per questo tenant.
        </p>
      )}

      {job?.status === 'completed' && job.result && (
        <ExposureResult result={job.result} />
      )}
    </div>
  )
}
