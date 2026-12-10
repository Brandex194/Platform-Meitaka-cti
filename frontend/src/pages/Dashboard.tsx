import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { getRoles } from '../lib/keycloak'
import { ActiveCampaigns } from '../dashboard/ActiveCampaigns'
import { CriticalCVEs } from '../dashboard/CriticalCVEs'
import { RiskClients } from '../dashboard/RiskClients'
import { IocMatches } from '../dashboard/IocMatches'
import { TenantOverview } from '../dashboard/TenantOverview'

export function Dashboard() {
  const isSuperAdmin = getRoles().includes('super_admin')

  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: api.dashboard.summary,
    refetchInterval: 60_000,
  })

  const { data: tenantsExposure } = useQuery({
    queryKey: ['tenants-exposure-overview'],
    queryFn: api.exposure.allTenants,
    enabled: isSuperAdmin,
    refetchInterval: 120_000,
  })

  if (isLoading) {
    return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 200, color: 'var(--text3)', fontSize: '.85rem', fontFamily: 'var(--mono)' }}>Caricamento…</div>
  }

  if (error || !data) {
    return <div style={{ background: 'rgba(244,63,94,.08)', border: '1px solid rgba(244,63,94,.2)', color: 'var(--critical)', padding: '10px 14px', borderRadius: 'var(--r-sm)', fontSize: '.82rem' }}>Errore nel caricamento della dashboard.</div>
  }

  const kpi = isSuperAdmin
    ? [
        { label: 'Campagne attive', val: data.active_campaigns.length, color: 'var(--high)' },
        { label: 'CVE critiche',    val: data.critical_cves.length,    color: 'var(--critical)' },
      ]
    : [
        { label: 'Campagne attive', val: data.active_campaigns.length, color: 'var(--high)' },
        { label: 'CVE critiche',    val: data.critical_cves.length,    color: 'var(--critical)' },
        { label: 'Asset a rischio', val: data.risk_clients.length,     color: 'var(--medium)' },
        { label: 'IOC match',       val: data.ioc_matches.length,      color: 'var(--accent)' },
      ]

  const cols = isSuperAdmin ? 'repeat(2,1fr)' : 'repeat(4,1fr)'

  return (
    <div data-testid="dashboard">
      {/* KPI strip */}
      <div style={{ display: 'flex', borderRadius: 'var(--r-md)', overflow: 'hidden', border: '1px solid var(--border)', borderTopColor: 'rgba(255,255,255,.10)', marginBottom: 14 }}>
        {kpi.map((k, i) => (
          <div key={k.label} style={{ flex: 1, padding: '10px 16px', background: 'var(--bg2)', borderRight: i < kpi.length - 1 ? '1px solid var(--border)' : 'none', display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <span style={{ fontFamily: 'var(--mono)', fontSize: '1.55rem', fontWeight: 700, color: k.color, lineHeight: 1 }}>{k.val}</span>
            <span style={{ fontSize: '.72rem', color: 'var(--text3)', fontWeight: 400 }}>{k.label}</span>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <ActiveCampaigns data={data.active_campaigns} />
        <CriticalCVEs data={data.critical_cves} />

        {isSuperAdmin ? (
          tenantsExposure ? <TenantOverview data={tenantsExposure} /> : null
        ) : (
          <>
            <RiskClients data={data.risk_clients} />
            <IocMatches data={data.ioc_matches} />
          </>
        )}
      </div>

    </div>
  )
}
