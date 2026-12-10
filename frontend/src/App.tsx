import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Dashboard } from './pages/Dashboard'
import { ExposureIntelligence } from './pages/ExposureIntelligence'
import { Cases } from './pages/Cases'
import { CaseDetail } from './pages/CaseDetail'
import { IntegrationKeys } from './pages/IntegrationKeys'
import { Assets } from './pages/Assets'
import { Alerts } from './pages/Alerts'
import { Tenants } from './pages/Tenants'
import { Collectors } from './pages/Collectors'
import { ScoreRules } from './pages/ScoreRules'
import { SecurityScanner } from './pages/SecurityScanner'
import { RedTeam } from './pages/RedTeam'
import { Actors } from './pages/Actors'
import { Campaigns } from './pages/Campaigns'
import { IOC } from './pages/IOC'
import { DarkWeb } from './pages/DarkWeb'
import { QuickReport } from './pages/QuickReport'
import { Observables } from './pages/Observables'
import { KnowledgeGraph } from './pages/KnowledgeGraph'
import { IntelReports } from './pages/IntelReports'
import { ImportExport } from './pages/ImportExport'
import { AttackMatrix } from './pages/AttackMatrix'
import { Arsenal } from './pages/Arsenal'
import { Sightings } from './pages/Sightings'
import { Victimology } from './pages/Victimology'
import { getRoles, getTenantId } from './lib/keycloak'
import type { UserProfile } from './types'
import { hasRole } from './types'

const qc = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
})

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

            {/* Operations */}
            <Route path="/actors" element={<Actors />} />
            <Route path="/campaigns" element={<Campaigns />} />
            <Route path="/cases" element={<Cases />} />
            <Route path="/cases/:id" element={<CaseDetail />} />
            <Route path="/ioc" element={<IOC />} />
            <Route path="/darkweb" element={<DarkWeb />} />
            <Route path="/exposure" element={<ExposureIntelligence />} />
            <Route path="/quick-report" element={<QuickReport />} />
            <Route path="/assets" element={<Assets />} />
            <Route path="/alerts" element={<Alerts />} />
            <Route path="/scanner" element={<SecurityScanner />} />
            <Route path="/redteam" element={<RedTeam />} />

            {/* Arsenal / Threat Intel */}
            <Route path="/attack" element={<AttackMatrix />} />
            <Route path="/arsenal" element={<Arsenal />} />
            <Route path="/sightings" element={<Sightings />} />
            <Route path="/victimology" element={<Victimology />} />

            {/* Knowledge Base */}
            <Route path="/observables" element={<Observables />} />
            <Route path="/graph" element={<KnowledgeGraph />} />
            <Route path="/reports" element={<IntelReports />} />
            <Route path="/import-export" element={<ImportExport />} />
            <Route
              path="/collectors"
              element={hasRole(user, 'super_admin', 'tenant_admin') ? <Collectors /> : <Navigate to="/" replace />}
            />
            <Route
              path="/keys"
              element={hasRole(user, 'super_admin', 'tenant_admin') ? <IntegrationKeys /> : <Navigate to="/" replace />}
            />

            {/* Management (super_admin only) */}
            <Route path="/tenants" element={hasRole(user, 'super_admin') ? <Tenants /> : <Navigate to="/" replace />} />
            <Route path="/score-rules" element={hasRole(user, 'super_admin') ? <ScoreRules /> : <Navigate to="/" replace />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
