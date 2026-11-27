import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { ActiveCampaigns } from '../dashboard/ActiveCampaigns'
import { CriticalCVEs } from '../dashboard/CriticalCVEs'
import { RiskClients } from '../dashboard/RiskClients'
import { IocMatches } from '../dashboard/IocMatches'

export function Dashboard() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: api.dashboard.summary,
    refetchInterval: 60_000,
  })

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center text-slate-400 text-sm">
        Caricamento…
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="rounded border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        Errore nel caricamento della dashboard.
      </div>
    )
  }

  return (
    <div data-testid="dashboard">
      <h1 className="mb-6 text-2xl font-bold text-slate-800">Cosa conta oggi</h1>
      <div className="grid gap-6 lg:grid-cols-2">
        <ActiveCampaigns data={data.active_campaigns} />
        <CriticalCVEs data={data.critical_cves} />
        <RiskClients data={data.risk_clients} />
        <IocMatches data={data.ioc_matches} />
      </div>
    </div>
  )
}
