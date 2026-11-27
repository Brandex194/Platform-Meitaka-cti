import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Dashboard } from './pages/Dashboard'
import { ExposureIntelligence } from './pages/ExposureIntelligence'
import { Cases } from './pages/Cases'
import { CaseDetail } from './pages/CaseDetail'
import { IntegrationKeys } from './pages/IntegrationKeys'
import { getRoles, getTenantId } from './lib/keycloak'
import type { UserProfile } from './types'
import { hasRole } from './types'

const qc = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
})

// Decoded from Keycloak token at mount — stable for the session lifetime
function buildUser(): UserProfile {
  const kc = (window as unknown as { _kc?: { tokenParsed?: { sub?: string; email?: string } } })._kc
  return {
    sub:       kc?.tokenParsed?.sub ?? '',
    email:     kc?.tokenParsed?.email ?? '',
    roles:     getRoles(),
    tenant_id: getTenantId(),
  }
}

export function App() {
  const user = buildUser()

  return (
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <Layout user={user}>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            {/* Admin-only guard: redirect non-admins away */}
            <Route
              path="/tenants"
              element={
                hasRole(user, 'super_admin')
                  ? <div className="text-slate-700">Gestione tenant (TODO passo 7+)</div>
                  : <Navigate to="/" replace />
              }
            />
            <Route
              path="/score-rules"
              element={
                hasRole(user, 'super_admin')
                  ? <div className="text-slate-700">Regole di scoring (TODO passo 7+)</div>
                  : <Navigate to="/" replace />
              }
            />
            <Route
              path="/collectors"
              element={
                hasRole(user, 'super_admin', 'tenant_admin')
                  ? <div className="text-slate-700">Collector (TODO passo 7+)</div>
                  : <Navigate to="/" replace />
              }
            />
            <Route path="/exposure" element={<ExposureIntelligence />} />
            <Route path="/cases" element={<Cases />} />
            <Route path="/cases/:id" element={<CaseDetail />} />
            <Route
              path="/keys"
              element={
                hasRole(user, 'super_admin', 'tenant_admin')
                  ? <IntegrationKeys />
                  : <Navigate to="/" replace />
              }
            />
            <Route path="/assets"  element={<div className="text-slate-700">Asset (TODO)</div>} />
            <Route path="/alerts"  element={<div className="text-slate-700">Alert (TODO)</div>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
