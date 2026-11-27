export type Level = 'low' | 'medium' | 'high' | 'critical'

export interface Campaign {
  family: string | null
  observations: number
  last_seen: string
  origin: string
}

export interface CriticalCve {
  cve_id: string
  cvss_base_score: number | null
  epss: number | null
  in_kev: boolean
  known_ransomware_campaign_use: string | null
  source_url: string
  retrieved_at: string
}

export interface RiskClient {
  id: string
  name: string
  reachability: string | null
  criticality: number | null
  score: number | null
  level: Level | null
  computed_at: string | null
}

export interface IocMatch {
  id: string
  asset_id: string
  asset_name: string
  sources: Array<{ type: string; id: string; url?: string }>
  level: Level
  created_at: string
}

export interface DashboardSummary {
  active_campaigns: Campaign[]
  critical_cves: CriticalCve[]
  risk_clients: RiskClient[]
  ioc_matches: IocMatch[]
}

// --- Cases ---

export type CaseStatus = 'open' | 'in_progress' | 'resolved' | 'closed'
export type SlaState = 'ok' | 'expiring_soon' | 'breach'

export interface CaseNote {
  id: string
  case_id: string
  author_id: string
  body: string
  created_at: string
}

export interface Case {
  id: string
  tenant_id: string
  title: string
  status: CaseStatus
  level: Level | null
  description: string | null
  assignee_id: string | null
  created_at: string
  updated_at: string
  closed_at: string | null
  deadline_at: string | null
  sla_state: SlaState
  hours_remaining?: number | null
}

export interface CytoNode {
  data: { id: string; label: string; type: string }
}

export interface CytoEdge {
  data: {
    id: string; source: string; target: string; label: string
    source_ref: string; source_url: string | null; finding_level: string
  }
}

export interface AttackGraph { nodes: CytoNode[]; edges: CytoEdge[] }

// --- Exposure Intelligence ---

export interface WhyFactor {
  name: string        // e.g. "severity", "is_kev", "floor_applied"
  value: number | boolean | string | null
  source: { type: string; id?: string; url?: string } | null
  rule_version: number
}

export interface WhyScore {
  factors: Record<string, number>
  inputs: Record<string, number | boolean | string | null>
  floor_applied: string | null
  rule_version: number
  sources: Array<{ type: string; id: string; url?: string }>
}

export interface ExposureFinding {
  id: string
  level: Level
  sources: Array<{ type: string; id: string; url?: string }>
  why: WhyScore
}

export interface ExposureAsset {
  id: string
  name: string
  reachability: string
  criticality: number
  score: number
  level: Level
  findings: ExposureFinding[]
}

export interface ExposureResult {
  tenant_id: string
  tenant_score: number
  tenant_level: Level
  tenant_effective_level: Level
  domain_scores: Record<string, number>
  total_assets: number
  assets: ExposureAsset[]
}

export type JobStatus = 'queued' | 'running' | 'completed' | 'failed'

export interface ExposureJob {
  job_id: string
  tenant_id: string
  status: JobStatus
  started_at?: number
  completed_at?: number
  error?: string
  result?: ExposureResult
}

export interface UserProfile {
  sub: string
  email: string
  roles: string[]
  tenant_id: string | null
}

export function hasRole(user: UserProfile, ...roles: string[]): boolean {
  return roles.some(r => user.roles.includes(r))
}
