import { type ReactNode, useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import type { UserProfile } from '../types'
import { hasRole } from '../types'
import kc from '../lib/keycloak'

interface LayoutProps { user: UserProfile; children: ReactNode }

const I = {
  dashboard:   <svg viewBox="0 0 16 16"><rect x="1" y="1" width="6" height="6" rx="1"/><rect x="9" y="1" width="6" height="6" rx="1"/><rect x="1" y="9" width="6" height="6" rx="1"/><rect x="9" y="9" width="6" height="6" rx="1"/></svg>,
  actors:      <svg viewBox="0 0 16 16"><circle cx="5" cy="5" r="3"/><path d="M1 14v-1a4 4 0 018 0v1"/><path d="M12 7c1.1 0 2 .9 2 2s-.9 2-2 2"/><path d="M14 7.5c.7.4 1.2 1.2 1.2 2v1H14"/></svg>,
  campaigns:   <svg viewBox="0 0 16 16"><path d="M1 8h14M8 1l3 7-3 7M5 3L2 8l3 5"/></svg>,
  cases:       <svg viewBox="0 0 16 16"><rect x="2" y="3" width="12" height="10" rx="1"/><path d="M5 3V2M11 3V2M2 7h12"/><line x1="5" y1="10" x2="9" y2="10"/><line x1="5" y1="8" x2="11" y2="8"/></svg>,
  ioc:         <svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6"/><circle cx="8" cy="8" r="2.2"/><line x1="8" y1="1" x2="8" y2="3"/><line x1="8" y1="13" x2="8" y2="15"/><line x1="1" y1="8" x2="3" y2="8"/><line x1="13" y1="8" x2="15" y2="8"/></svg>,
  darkweb:     <svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6"/><path d="M8 2C8 2 5.5 5 5.5 8s2.5 6 2.5 6M8 2c0 0 2.5 3 2.5 6s-2.5 6-2.5 6M2 8h12"/></svg>,
  exposure:    <svg viewBox="0 0 16 16"><path d="M2 10L6 6L9 9L14 4"/><polyline points="12,4 14,4 14,6"/></svg>,
  quickreport: <svg viewBox="0 0 16 16"><rect x="2" y="1" width="12" height="14" rx="1.5"/><line x1="5" y1="5" x2="11" y2="5"/><line x1="5" y1="8" x2="11" y2="8"/><path d="M5 11h3.5"/><path d="M9.6 10.3l.9.9 1.7-1.7"/></svg>,
  assets:      <svg viewBox="0 0 16 16"><rect x="2" y="4" width="12" height="9" rx="1"/><path d="M5 4V3a1 1 0 011-1h4a1 1 0 011 1v1"/><line x1="8" y1="8" x2="8" y2="8.01"/></svg>,
  alerts:      <svg viewBox="0 0 16 16"><path d="M8 2l5.2 9H2.8L8 2z"/><line x1="8" y1="7" x2="8" y2="9.5"/><circle cx="8" cy="11" r=".5" fill="currentColor"/></svg>,
  graph:       <svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="2"/><circle cx="2" cy="4" r="1.5"/><circle cx="14" cy="4" r="1.5"/><circle cx="2" cy="12" r="1.5"/><circle cx="14" cy="12" r="1.5"/><line x1="8" y1="6" x2="2" y2="4"/><line x1="8" y1="6" x2="14" y2="4"/><line x1="8" y1="10" x2="2" y2="12"/><line x1="8" y1="10" x2="14" y2="12"/></svg>,
  observables: <svg viewBox="0 0 16 16"><circle cx="5" cy="8" r="2.5"/><circle cx="11" cy="8" r="2.5"/><line x1="7.5" y1="8" x2="8.5" y2="8"/><path d="M5 5.5V2M5 10.5V14M11 5.5V2M11 10.5V14"/></svg>,
  reports:     <svg viewBox="0 0 16 16"><rect x="2" y="1" width="12" height="14" rx="1"/><line x1="5" y1="5" x2="11" y2="5"/><line x1="5" y1="8" x2="11" y2="8"/><line x1="5" y1="11" x2="8" y2="11"/></svg>,
  importexport:<svg viewBox="0 0 16 16"><path d="M3 8h10M10 5l3 3-3 3"/><path d="M8 2v3M8 11v3" opacity=".5"/></svg>,
  keys:        <svg viewBox="0 0 16 16"><circle cx="5.5" cy="9.5" r="3.5"/><path d="M8.5 7l5-5M12 2l2 2M13 5l-1.5 1.5"/></svg>,
  collectors:  <svg viewBox="0 0 16 16"><rect x="1" y="5" width="5" height="6" rx="1"/><rect x="10" y="5" width="5" height="6" rx="1"/><line x1="6" y1="8" x2="10" y2="8"/><circle cx="8" cy="8" r="1"/></svg>,
  tenants:     <svg viewBox="0 0 16 16"><circle cx="6" cy="5" r="3"/><path d="M1 15v-1a5 5 0 0110 0v1"/><circle cx="13" cy="7" r="2"/><path d="M15 15v-1a3 3 0 00-4 0"/></svg>,
  rules:       <svg viewBox="0 0 16 16"><path d="M8 1L14 4V9C14 12.3 11.3 14.9 8 16 4.7 14.9 2 12.3 2 9V4L8 1Z"/></svg>,
  scanner:     <svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="5"/><path d="M8 3v5l3 2" strokeLinecap="round"/><circle cx="8" cy="8" r="1.5" fill="currentColor" stroke="none"/></svg>,
  redteam:     <svg viewBox="0 0 16 16"><path d="M2 13L6 9M9 2l5 5-3 3-5-5z" strokeLinecap="round" strokeLinejoin="round"/><circle cx="4.5" cy="11.5" r="1.5"/></svg>,
  attack:      <svg viewBox="0 0 16 16"><rect x="1" y="1" width="3" height="3" rx=".5"/><rect x="6" y="1" width="3" height="3" rx=".5"/><rect x="11" y="1" width="4" height="3" rx=".5"/><rect x="1" y="6" width="3" height="3" rx=".5"/><rect x="6" y="6" width="3" height="3" rx=".5"/><rect x="11" y="6" width="4" height="3" rx=".5" opacity=".4"/><rect x="1" y="11" width="3" height="4" rx=".5" opacity=".3"/><rect x="6" y="11" width="3" height="4" rx=".5"/><rect x="11" y="11" width="4" height="4" rx=".5" opacity=".5"/></svg>,
  arsenal:     <svg viewBox="0 0 16 16"><path d="M4 12L2 14M12 4l2-2M4 4L2 2M12 12l2 2"/><rect x="5" y="5" width="6" height="6" rx="1"/><circle cx="8" cy="8" r="1.5" fill="currentColor" stroke="none"/></svg>,
  sightings:   <svg viewBox="0 0 16 16"><path d="M1 8S4 3 8 3s7 5 7 5-3 5-7 5-7-5-7-5z"/><circle cx="8" cy="8" r="2.5"/></svg>,
  victimology: <svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6"/><path d="M8 2v6M8 2C5 4 3.5 6 3.5 8M8 2c3 2 4.5 4 4.5 6M2 8h12M8 14C5 12 3.5 10 3.5 8M8 14c3-2 4.5-4 4.5-6"/></svg>,
}

type NavItem = { label: string; to: string; icon: ReactNode; roles?: string[] }

const NAV_INTEL: NavItem[] = [
  { label: 'Dashboard', to: '/', icon: I.dashboard },
]
const NAV_OPS: NavItem[] = [
  { label: 'Threat Actors',    to: '/actors',       icon: I.actors },
  { label: 'Campaigns',        to: '/campaigns',    icon: I.campaigns },
  { label: 'Cases',            to: '/cases',        icon: I.cases },
  { label: 'IOC Intelligence', to: '/ioc',          icon: I.ioc },
  { label: 'Dark Web Intel',   to: '/darkweb',      icon: I.darkweb },
  { label: 'Exposure Ops',     to: '/exposure',     icon: I.exposure },
  { label: 'Quick Report',     to: '/quick-report', icon: I.quickreport },
  { label: 'Assets',           to: '/assets',       icon: I.assets },
  { label: 'Alerts',           to: '/alerts',       icon: I.alerts },
  { label: 'Security Scanner', to: '/scanner',      icon: I.scanner },
  { label: 'Red Team Ops',     to: '/redteam',      icon: I.redteam },
]
const NAV_ARSENAL: NavItem[] = [
  { label: 'ATT&CK Matrix',  to: '/attack',       icon: I.attack },
  { label: 'Malware Arsenal',to: '/arsenal',       icon: I.arsenal },
  { label: 'Sightings',      to: '/sightings',     icon: I.sightings },
  { label: 'Victimology',    to: '/victimology',   icon: I.victimology },
]
const NAV_KB: NavItem[] = [
  { label: 'Observables',    to: '/observables',   icon: I.observables },
  { label: 'Knowledge Graph',to: '/graph',         icon: I.graph },
  { label: 'Intel Reports',  to: '/reports',       icon: I.reports },
  { label: 'Import / Export',to: '/import-export', icon: I.importexport },
  { label: 'Collectors',     to: '/collectors',    icon: I.collectors, roles: ['super_admin','tenant_admin'] },
  { label: 'API Keys',       to: '/keys',          icon: I.keys,       roles: ['super_admin','tenant_admin'] },
]
const NAV_MGMT: NavItem[] = [
  { label: 'Tenants', to: '/tenants',     icon: I.tenants, roles: ['super_admin'] },
  { label: 'Regole',  to: '/score-rules', icon: I.rules,   roles: ['super_admin'] },
]

function SbSection({ label }: { label: string }) {
  return (
    <div style={{ fontSize: '.65rem', fontWeight: 500, color: 'var(--text4)', letterSpacing: '.01em', padding: '14px 14px 4px' }}>
      {label}
    </div>
  )
}

function SbItem({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link to={item.to} style={{
      display: 'flex', alignItems: 'center', gap: 10, padding: '7px 14px', margin: '1px 6px',
      borderRadius: 'var(--r-sm)', fontSize: '.81rem', fontWeight: active ? 500 : 400,
      color: active ? 'var(--accent)' : 'var(--text3)',
      background: active ? 'rgba(245,158,11,.08)' : 'transparent',
      textDecoration: 'none', transition: 'all var(--t-sm) var(--ease)', position: 'relative',
    }}
    onMouseOver={e => { if (!active) e.currentTarget.style.background = 'rgba(255,255,255,.04)'; e.currentTarget.style.color = active ? 'var(--accent)' : 'var(--text2)' }}
    onMouseOut={e => { e.currentTarget.style.background = active ? 'rgba(245,158,11,.08)' : 'transparent'; e.currentTarget.style.color = active ? 'var(--accent)' : 'var(--text3)' }}
    >
      {active && <span style={{ position: 'absolute', left: 0, top: '20%', bottom: '20%', width: 3, background: 'var(--accent)', borderRadius: '0 3px 3px 0' }} />}
      <span style={{ width: 15, height: 15, flexShrink: 0, display: 'flex', alignItems: 'center', stroke: 'currentColor', fill: 'none', strokeWidth: 1.5 }}>
        {item.icon}
      </span>
      <span>{item.label}</span>
    </Link>
  )
}

function useClock() {
  const [t, setT] = useState(() => new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' }))
  useEffect(() => { const id = setInterval(() => setT(new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' })), 1000); return () => clearInterval(id) }, [])
  return t
}

const ALL_NAV = [...NAV_INTEL, ...NAV_OPS, ...NAV_ARSENAL, ...NAV_KB, ...NAV_MGMT]

export function Layout({ user, children }: LayoutProps) {
  const { pathname } = useLocation()
  const clock = useClock()
  const f = (items: NavItem[]) => items.filter(n => !n.roles || hasRole(user, ...n.roles))
  const intel = f(NAV_INTEL), ops = f(NAV_OPS), arsenal = f(NAV_ARSENAL), kb = f(NAV_KB), mgmt = f(NAV_MGMT)
  const currentPage = ALL_NAV.find(n => n.to === pathname || (n.to !== '/' && pathname.startsWith(n.to + '/')))

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      {/* Sidebar */}
      <aside style={{ width: 220, flexShrink: 0, display: 'flex', flexDirection: 'column', background: 'var(--bg2)', borderRight: '1px solid var(--border)', overflowY: 'auto', boxShadow: '2px 0 10px rgba(0,0,0,.35)' }}>
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '16px 14px 12px', borderBottom: '1px solid var(--border)' }}>
          <div style={{ width: 30, height: 30, borderRadius: 'var(--r-md)', background: 'linear-gradient(135deg,rgba(245,158,11,.28),rgba(217,119,6,.12))', border: '1px solid rgba(245,158,11,.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: '0 2px 8px rgba(245,158,11,.12)' }}>
            <svg viewBox="0 0 14 14" width={15} height={15} stroke="var(--accent)" fill="none" strokeWidth={1.5}>
              <path d="M7 1L13 4V8C13 10.8 10.3 13.1 7 14 3.7 13.1 1 10.8 1 8V4L7 1Z"/>
            </svg>
          </div>
          <div>
            <div style={{ fontSize: '.85rem', fontWeight: 600, color: 'var(--text)', letterSpacing: '.02em' }}>Meitaka CTI</div>
            <div style={{ fontSize: '.63rem', color: 'var(--text4)', fontFamily: 'var(--mono)', marginTop: 1 }}>v1.0 · Threat Intelligence</div>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, paddingBottom: 8 }}>
          <SbSection label="Intelligence" />
          {intel.map(n => <SbItem key={n.to} item={n} active={pathname === n.to} />)}

          <SbSection label="Operations" />
          {ops.map(n => <SbItem key={n.to} item={n} active={pathname === n.to || pathname.startsWith(n.to + '/')} />)}

          {arsenal.length > 0 && (
            <>
              <SbSection label="Arsenal" />
              {arsenal.map(n => <SbItem key={n.to} item={n} active={pathname === n.to} />)}
            </>
          )}

          {kb.length > 0 && (
            <>
              <SbSection label="Knowledge Base" />
              {kb.map(n => <SbItem key={n.to} item={n} active={pathname === n.to} />)}
            </>
          )}

          {mgmt.length > 0 && (
            <>
              <SbSection label="Management" />
              {mgmt.map(n => <SbItem key={n.to} item={n} active={pathname === n.to} />)}
            </>
          )}
        </nav>

        {/* User footer */}
        <div style={{ padding: '10px 12px', borderTop: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 26, height: 26, borderRadius: 'var(--r-full)', background: 'rgba(245,158,11,.1)', border: '1px solid rgba(245,158,11,.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '.72rem', fontWeight: 600, color: 'var(--accent)', flexShrink: 0 }}>
            {(user.email?.[0] ?? '?').toUpperCase()}
          </div>
          <div style={{ flex: 1, minWidth: 0, fontSize: '.71rem', color: 'var(--text2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {user.email}
          </div>
          <button onClick={() => kc.logout()} style={{ background: 'none', border: '1px solid var(--border2)', borderRadius: 'var(--r-xs)', padding: '3px 7px', color: 'var(--text3)', fontSize: '.68rem', cursor: 'pointer', fontFamily: 'var(--mono)' }}>
            Esci
          </button>
        </div>
      </aside>

      {/* Main */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* Topbar */}
        <div style={{ height: 40, flexShrink: 0, borderBottom: '1px solid var(--border)', background: 'var(--bg2)', display: 'flex', alignItems: 'center', padding: '0 20px', gap: 14 }}>
          {/* Breadcrumb */}
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 6, fontSize: '.76rem' }}>
            <span style={{ color: 'var(--text4)' }}>Meitaka CTI</span>
            {currentPage && currentPage.to !== '/' && (
              <>
                <span style={{ color: 'var(--text4)', opacity: .4 }}>/</span>
                <span style={{ color: 'var(--text2)', fontWeight: 500 }}>{currentPage.label}</span>
              </>
            )}
            {pathname === '/' && <span style={{ color: 'var(--text2)', fontWeight: 500 }}>Dashboard</span>}
          </div>

          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontFamily: 'var(--mono)', fontSize: '.66rem', color: 'var(--low)' }}>
            <span style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--low)', animation: 'pulse 2s infinite' }} />
            LIVE
          </span>
          <span style={{ fontFamily: 'var(--mono)', fontSize: '.68rem', background: 'var(--accent-dim)', border: '1px solid rgba(245,158,11,.2)', padding: '2px 8px', borderRadius: 'var(--r-xs)', color: 'var(--accent)' }}>
            {user.roles.includes('super_admin') ? 'Super admin' : user.roles.includes('tenant_admin') ? 'Admin' : 'Analyst'}
          </span>
          <span style={{ fontFamily: 'var(--mono)', fontSize: '.66rem', color: 'var(--text4)' }}>{clock}</span>
        </div>
        <main style={{ flex: 1, overflowY: 'auto', padding: '20px 24px' }}>
          {children}
        </main>
      </div>
    </div>
  )
}
