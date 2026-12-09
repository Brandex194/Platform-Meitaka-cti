import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { getRoles } from '../lib/keycloak'
import type { QuickReportData, QuickReportCve, QuickReportCampaign, Tenant } from '../types'
import { LevelBadge } from '../components/LevelBadge'

function fmt(iso: string) {
  return new Date(iso).toLocaleDateString('it-IT', { day: '2-digit', month: 'short', year: 'numeric' })
}

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
}

function CvssBar({ score }: { score: number | null }) {
  if (score == null) return null
  const color = score >= 9 ? 'var(--critical)' : score >= 7 ? 'var(--high)' : 'var(--medium)'
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
      <div style={{ width: 48, height: 3, background: 'var(--bg4)', borderRadius: 2, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${(score / 10) * 100}%`, background: color, borderRadius: 2 }} />
      </div>
      <span style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', color, fontWeight: 700 }}>{score.toFixed(1)}</span>
    </div>
  )
}

function SectionHeader({ title, color }: { title: string; color: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 10, paddingBottom: 8, borderBottom: `1px solid ${color}22` }}>
      <div style={{ width: 3, height: 13, background: color, borderRadius: 2, flexShrink: 0 }} />
      <span style={{ fontSize: '.8rem', fontWeight: 600, color: 'var(--text2)', letterSpacing: '.01em' }}>{title}</span>
    </div>
  )
}

function CveCard({ cve, idx }: { cve: QuickReportCve; idx: number }) {
  const isKev = cve.in_kev
  const epss = cve.epss != null ? Math.round(cve.epss * 100) : null
  const color = (cve.cvss_base_score ?? 0) >= 9 ? 'var(--critical)' : 'var(--high)'

  return (
    <div style={{
      background: 'var(--bg3)', border: '1px solid var(--border)',
      borderLeft: `3px solid ${color}`, borderRadius: 'var(--r-sm)',
      padding: '11px 14px', marginBottom: 8, position: 'relative',
      animation: `fadeUp ${80 + idx * 50}ms ease both`,
    }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginBottom: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <code style={{ fontFamily: 'var(--mono)', fontSize: '.82rem', fontWeight: 700, color }}>{cve.cve_id}</code>
          {isKev && (
            <span style={{ background: 'rgba(244,63,94,.15)', color: 'var(--critical)', border: '1px solid rgba(244,63,94,.3)', borderRadius: 'var(--r-xs)', padding: '1px 6px', fontSize: '.62rem', fontWeight: 700, fontFamily: 'var(--mono)' }}>
              KEV
            </span>
          )}
          {cve.known_ransomware_campaign_use && (
            <span style={{ background: 'rgba(249,115,22,.1)', color: 'var(--high)', border: '1px solid rgba(249,115,22,.2)', borderRadius: 'var(--r-xs)', padding: '1px 6px', fontSize: '.62rem', fontFamily: 'var(--mono)' }}>
              ransomware
            </span>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
          <CvssBar score={cve.cvss_base_score} />
          {epss != null && (
            <span style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', color: epss >= 70 ? 'var(--critical)' : 'var(--high)' }}>
              EPSS <strong>{epss}%</strong>
            </span>
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8, fontSize: '.72rem' }}>
        <div>
          <span style={{ color: 'var(--text4)', fontFamily: 'var(--mono)' }}>Stato exploit</span>
          <div style={{ color: isKev ? 'var(--critical)' : epss && epss >= 70 ? 'var(--high)' : 'var(--medium)', fontWeight: 600, marginTop: 1 }}>
            {isKev ? '⚠ In-the-wild (KEV)' : epss && epss >= 70 ? 'PoC / Alta probabilità' : 'Nessun exploit noto'}
          </div>
        </div>
        <div>
          <span style={{ color: 'var(--text4)', fontFamily: 'var(--mono)' }}>Vettore</span>
          <div style={{ color: 'var(--text2)', marginTop: 1 }}>
            {(cve.cvss_base_score ?? 0) >= 9 ? 'RCE / Pre-auth' : (cve.cvss_base_score ?? 0) >= 7 ? 'Privilege Escalation' : 'Info Disclosure'}
          </div>
        </div>
        <div>
          <span style={{ color: 'var(--text4)', fontFamily: 'var(--mono)' }}>Priorità patch</span>
          <div style={{ color: isKev || (epss ?? 0) >= 0.7 ? 'var(--critical)' : 'var(--high)', fontWeight: 600, marginTop: 1 }}>
            {isKev ? 'Immediata · CISA KEV' : (epss ?? 0) >= 0.7 ? 'Alta · EPSS ≥ 70%' : 'Normale'}
          </div>
        </div>
      </div>

      {cve.known_ransomware_campaign_use && (
        <div style={{ marginTop: 8, padding: '5px 9px', background: 'rgba(249,115,22,.06)', borderRadius: 'var(--r-xs)', fontSize: '.72rem', color: 'var(--high)', fontFamily: 'var(--mono)' }}>
          Uso ransomware documentato: {cve.known_ransomware_campaign_use}
        </div>
      )}
    </div>
  )
}

function CampaignRow({ camp, idx }: { camp: QuickReportCampaign; idx: number }) {
  const heat = Math.min(100, (camp.observations / 20) * 100)
  const color = heat >= 70 ? 'var(--critical)' : heat >= 40 ? 'var(--high)' : 'var(--medium)'
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '9px 0', borderBottom: idx < 5 ? '1px solid var(--border)' : 'none' }}>
      <div style={{ width: 36, height: 36, borderRadius: 'var(--r-sm)', background: `${color}18`, border: `1px solid ${color}33`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <span style={{ fontFamily: 'var(--mono)', fontSize: '.75rem', fontWeight: 700, color }}>{idx + 1}</span>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
          <span style={{ fontWeight: 600, color: 'var(--text)', fontSize: '.86rem' }}>{camp.group_name}</span>
          <span style={{ fontFamily: 'var(--mono)', fontSize: '.68rem', color: 'var(--text4)' }}>ultimo: {fmt(camp.last_seen)}</span>
        </div>
        <div style={{ height: 3, background: 'var(--bg4)', borderRadius: 2, overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${heat}%`, background: color, borderRadius: 2 }} />
        </div>
      </div>
      <div style={{ flexShrink: 0, textAlign: 'right' }}>
        <span style={{ fontFamily: 'var(--mono)', fontSize: '.82rem', fontWeight: 700, color }}>{camp.observations}</span>
        <div style={{ fontSize: '.62rem', color: 'var(--text4)' }}>osservazioni</div>
      </div>
    </div>
  )
}

function ReportView({ data }: { data: QuickReportData }) {
  const kevCves = data.cves.filter(c => c.in_kev)
  const highCves = data.cves.filter(c => !c.in_kev)
  const exp = data.exposure

  const checklist: string[] = []
  if (kevCves.length > 0)
    checklist.push(`[Patching] Applicare immediatamente le patch per ${kevCves.map(c => c.cve_id).join(', ')} (presenti in CISA KEV — exploit in-the-wild confermato).`)
  if (data.campaigns.length > 0)
    checklist.push(`[Threat Hunting] Verificare IOC dei gruppi ransomware attivi: ${data.campaigns.slice(0, 3).map(c => c.group_name).join(', ')}. Eseguire query EDR su processi anomali.`)
  if (exp && (exp.tenant_score ?? 0) >= 70)
    checklist.push(`[SOC] Il tenant ${data.tenant.name} ha score ${exp.tenant_score}/100 (${exp.tenant_effective_level}). Priorità: ${exp.assets.filter(a => a.level === 'critical' || a.level === 'high').map(a => a.name).join(', ')}.`)
  if (data.ioc_matches.length > 0)
    checklist.push(`[Incident Response] ${data.ioc_matches.length} match IOC rilevati negli ultimi 7 giorni. Avviare triage sugli asset colpiti.`)
  checklist.push('[Governance] Verificare obbligo di notifica ACN/NIS2 per i sistemi critici esposti con CVE in KEV.')

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>

      {/* Header bollettino */}
      <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', padding: '14px 18px', borderLeft: '4px solid var(--accent)' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <div style={{ fontSize: '1.08rem', fontWeight: 700, color: 'var(--text)', marginBottom: 3 }}>
              Threat Intel Daily — {fmt(data.generated_at)}
            </div>
            <div style={{ fontSize: '.75rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>
              Tenant: <strong style={{ color: 'var(--text2)' }}>{data.tenant.name}</strong> · Generato: {fmtTime(data.generated_at)}
            </div>
          </div>
          {exp && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 14px', background: 'var(--bg3)', borderRadius: 'var(--r-sm)', border: '1px solid var(--border2)' }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontFamily: 'var(--mono)', fontSize: '1.5rem', fontWeight: 800, color: exp.tenant_score >= 80 ? 'var(--critical)' : exp.tenant_score >= 60 ? 'var(--high)' : 'var(--medium)', lineHeight: 1 }}>{exp.tenant_score}</div>
                <div style={{ fontSize: '.6rem', color: 'var(--text4)', marginTop: 1 }}>/100</div>
              </div>
              <div>
                <LevelBadge level={exp.tenant_effective_level} />
                <div style={{ fontSize: '.65rem', color: 'var(--text4)', marginTop: 3 }}>Risk Score</div>
              </div>
            </div>
          )}
        </div>

        {/* Summary mini-KPI */}
        <div style={{ display: 'flex', borderRadius: 'var(--r-sm)', overflow: 'hidden', border: '1px solid var(--border)', marginTop: 12 }}>
          {[
            { label: 'CVE in KEV', val: kevCves.length, color: kevCves.length ? 'var(--critical)' : 'var(--text3)' },
            { label: 'CVE alta priorità', val: highCves.length, color: highCves.length ? 'var(--high)' : 'var(--text3)' },
            { label: 'Campagne attive', val: data.campaigns.length, color: data.campaigns.length ? 'var(--high)' : 'var(--text3)' },
            { label: 'IOC match 7gg', val: data.ioc_matches.length, color: data.ioc_matches.length ? 'var(--medium)' : 'var(--text3)' },
          ].map((k, i, arr) => (
            <div key={k.label} style={{ flex: 1, background: 'var(--bg3)', padding: '8px 12px', borderRight: i < arr.length - 1 ? '1px solid var(--border)' : 'none', display: 'flex', alignItems: 'baseline', gap: 6 }}>
              <span style={{ fontFamily: 'var(--mono)', fontSize: '1.2rem', fontWeight: 700, color: k.color, lineHeight: 1 }}>{k.val}</span>
              <span style={{ fontSize: '.62rem', color: 'var(--text4)' }}>{k.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* CVE critiche / KEV */}
      {kevCves.length > 0 && (
        <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', padding: '14px 16px' }}>
          <SectionHeader title="Minacce critiche — In-The-Wild & CISA KEV" color="var(--critical)" />
          {kevCves.map((cve, i) => <CveCard key={cve.cve_id} cve={cve} idx={i} />)}
        </div>
      )}

      {/* Vulnerabilità alto impatto */}
      {highCves.length > 0 && (
        <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', padding: '14px 16px' }}>
          <SectionHeader title="Vulnerabilità ad alto impatto" color="var(--high)" />
          {highCves.map((cve, i) => <CveCard key={cve.cve_id} cve={cve} idx={i} />)}
        </div>
      )}

      {/* Campagne ransomware */}
      {data.campaigns.length > 0 && (
        <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', padding: '14px 16px' }}>
          <SectionHeader title="Campagne ransomware attive" color="var(--high)" />
          <div style={{ fontSize: '.72rem', color: 'var(--text4)', fontFamily: 'var(--mono)', marginBottom: 10 }}>Ultimi 21 giorni · ordinate per volume osservazioni</div>
          {data.campaigns.map((c, i) => <CampaignRow key={c.group_name} camp={c} idx={i} />)}
        </div>
      )}

      {/* Postura tenant */}
      {exp && (
        <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', padding: '14px 16px' }}>
          <SectionHeader title={`Postura tenant — ${data.tenant.name}`} color="var(--accent)" />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 10, marginBottom: 14 }}>
            {Object.entries(exp.domain_scores).map(([domain, score]) => (
              <div key={domain} style={{ background: 'var(--bg3)', borderRadius: 'var(--r-sm)', padding: '10px 12px', textAlign: 'center' }}>
                <div style={{ fontFamily: 'var(--mono)', fontSize: '1.3rem', fontWeight: 700, color: score >= 80 ? 'var(--critical)' : score >= 60 ? 'var(--high)' : 'var(--medium)', lineHeight: 1 }}>{score}</div>
                <div style={{ fontSize: '.65rem', color: 'var(--text4)', textTransform: 'capitalize', marginTop: 3 }}>{domain}</div>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {exp.assets.map(a => (
              <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 11px', background: 'var(--bg3)', borderRadius: 'var(--r-sm)', border: '1px solid var(--border)' }}>
                <LevelBadge level={a.level} />
                <span style={{ fontWeight: 600, color: 'var(--text)', fontSize: '.84rem', flex: 1 }}>{a.name}</span>
                <span style={{ fontFamily: 'var(--mono)', fontSize: '.75rem', color: 'var(--text3)' }}>{a.reachability}</span>
                <span style={{ fontFamily: 'var(--mono)', fontSize: '.82rem', fontWeight: 700, color: a.score >= 80 ? 'var(--critical)' : a.score >= 60 ? 'var(--high)' : 'var(--medium)' }}>{a.score}/100</span>
                <span style={{ fontSize: '.69rem', color: 'var(--text4)' }}>{a.findings.length} finding{a.findings.length !== 1 ? 's' : ''}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* IOC matches */}
      {data.ioc_matches.length > 0 && (
        <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', padding: '14px 16px' }}>
          <SectionHeader title="IOC match recenti (7 giorni)" color="var(--medium)" />
          {data.ioc_matches.map(ioc => (
            <div key={ioc.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 0', borderBottom: '1px solid var(--border)' }}>
              <LevelBadge level={ioc.level} />
              <span style={{ flex: 1, fontSize: '.82rem', color: 'var(--text2)' }}>{ioc.asset_name}</span>
              <code style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', color: 'var(--accent)' }}>
                {Array.isArray(ioc.sources) && ioc.sources[0] ? `${ioc.sources[0].type}:${ioc.sources[0].id}` : '—'}
              </code>
              <span style={{ fontSize: '.68rem', color: 'var(--text4)', fontFamily: 'var(--mono)' }}>{fmt(ioc.created_at)}</span>
            </div>
          ))}
        </div>
      )}

      {/* ⚡ Checklist operativa */}
      <div style={{ background: 'var(--bg2)', border: '1px solid rgba(245,158,11,.2)', borderRadius: 'var(--r-md)', padding: '14px 16px' }}>
        <SectionHeader title="Checklist operativa — azioni per oggi" color="var(--accent)" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {checklist.map((item, i) => {
            const bracket = item.match(/^\[([^\]]+)\]/)?.[1] ?? ''
            const text = item.replace(/^\[[^\]]+\]\s*/, '')
            const tagColor = bracket === 'Patching' ? 'var(--critical)' : bracket === 'SOC' || bracket === 'Threat Hunting' ? 'var(--high)' : bracket === 'Incident Response' ? 'var(--medium)' : 'var(--accent)'
            return (
              <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '9px 11px', background: 'var(--bg3)', borderRadius: 'var(--r-sm)', border: '1px solid var(--border)' }}>
                <div style={{ width: 16, height: 16, border: '1.5px solid var(--border2)', borderRadius: 3, flexShrink: 0, marginTop: 1 }} />
                <div style={{ flex: 1, fontSize: '.8rem' }}>
                  {bracket && <span style={{ fontFamily: 'var(--mono)', fontSize: '.68rem', fontWeight: 700, color: tagColor, background: `${tagColor}18`, padding: '1px 7px', borderRadius: 'var(--r-xs)', marginRight: 7 }}>{bracket}</span>}
                  <span style={{ color: 'var(--text2)' }}>{text}</span>
                </div>
              </div>
            )
          })}
        </div>
      </div>

    </div>
  )
}

export function QuickReport() {
  const isSuperAdmin = getRoles().includes('super_admin')
  const [selected, setSelected] = useState<string | null>(null)
  const [generating, setGenerating] = useState(false)
  const [report, setReport] = useState<QuickReportData | null>(null)
  const [error, setError] = useState<string | null>(null)

  const { data: tenants = [] } = useQuery<Tenant[]>({
    queryKey: ['tenants'],
    queryFn: api.tenants.list,
    enabled: isSuperAdmin,
  })

  async function generate() {
    const tid = isSuperAdmin ? selected ?? undefined : undefined
    if (isSuperAdmin && !selected) return
    setGenerating(true)
    setError(null)
    try {
      const r = await api.reports.quick(tid)
      setReport(r)
    } catch (e) {
      setError(String(e))
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div data-testid="quickreport-page" style={{ display: 'flex', height: 'calc(100vh - 100px)', overflow: 'hidden' }}>
      {/* Sidebar */}
      <div style={{ width: 220, flexShrink: 0, background: 'var(--bg2)', borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '11px 12px', borderBottom: '1px solid var(--border)' }}>
          <div style={{ fontSize: '.82rem', fontWeight: 600, color: 'var(--text)', marginBottom: 2 }}>Quick Report</div>
          <div style={{ fontSize: '.67rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>Bollettino Threat Intel Daily</div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '8px 9px' }}>
          {isSuperAdmin ? (
            tenants.map(t => (
              <button key={t.id} onClick={() => { setSelected(t.id); setReport(null) }}
                style={{
                  width: '100%', textAlign: 'left',
                  background: selected === t.id ? 'var(--accent-dim)' : 'transparent',
                  border: `1px solid ${selected === t.id ? 'rgba(245,158,11,.3)' : 'transparent'}`,
                  borderRadius: 'var(--r-sm)', padding: '7px 10px',
                  fontSize: '.81rem', color: selected === t.id ? 'var(--accent)' : 'var(--text2)',
                  cursor: 'pointer', marginBottom: 2, transition: 'all 140ms',
                }}>
                {t.name}
              </button>
            ))
          ) : (
            <div style={{ padding: '10px 4px', fontSize: '.75rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>
              Pronto per il tuo tenant.
            </div>
          )}
        </div>

        <div style={{ padding: 9, borderTop: '1px solid var(--border)' }}>
          <button
            onClick={generate}
            disabled={generating || (isSuperAdmin && !selected)}
            style={{
              width: '100%',
              background: generating ? 'var(--bg3)' : 'var(--accent2)',
              border: 'none', color: generating ? 'var(--text3)' : '#000',
              borderRadius: 'var(--r-sm)', padding: '8px 0',
              fontSize: '.8rem', fontWeight: 600, cursor: 'pointer',
              opacity: (isSuperAdmin && !selected) ? .4 : 1,
              transition: 'all 140ms',
            }}>
            {generating ? 'Generazione…' : '▶ Genera Bollettino'}
          </button>
        </div>
      </div>

      {/* Report area */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px' }}>
        {error && (
          <div style={{ background: 'rgba(244,63,94,.08)', border: '1px solid rgba(244,63,94,.2)', color: 'var(--critical)', padding: '10px 14px', borderRadius: 'var(--r-sm)', marginBottom: 14, fontSize: '.82rem' }}>
            {error}
          </div>
        )}

        {!report && !error && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 14, color: 'var(--text3)' }}>
            <svg width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="rgba(245,158,11,.2)" strokeWidth="1">
              <path d="M12 2L2 7l10 5 10-5-10-5z"/>
              <path d="M2 17l10 5 10-5"/>
              <path d="M2 12l10 5 10-5"/>
            </svg>
            <div style={{ fontSize: '.9rem', fontWeight: 600, color: 'var(--text2)' }}>Threat Intel Daily</div>
            <div style={{ fontSize: '.75rem', color: 'var(--text4)', textAlign: 'center', maxWidth: 260, lineHeight: 1.6 }}>
              {isSuperAdmin
                ? 'Seleziona un tenant dalla lista e genera il bollettino con CVE critiche, campagne attive e postura di rischio.'
                : 'Clicca "Genera Bollettino" per il briefing di oggi con CVE critiche, campagne attive e postura del tuo tenant.'}
            </div>
          </div>
        )}

        {report && <ReportView data={report} />}
      </div>
    </div>
  )
}
