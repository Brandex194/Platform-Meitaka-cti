import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import type { UserProfile } from '../types'
import { hasRole } from '../types'
import kc from '../lib/keycloak'

interface LayoutProps {
  user: UserProfile
  children: ReactNode
}

const NAV: Array<{ label: string; to: string; roles?: string[] }> = [
  { label: 'Dashboard', to: '/' },
  { label: 'Exposure',  to: '/exposure' },
  { label: 'Asset',     to: '/assets' },
  { label: 'Case',      to: '/cases' },
  { label: 'Alert',     to: '/alerts' },
  { label: 'Chiavi',   to: '/keys', roles: ['super_admin', 'tenant_admin'] },
  { label: 'Collector', to: '/collectors', roles: ['super_admin', 'tenant_admin'] },
  { label: 'Tenant',    to: '/tenants',    roles: ['super_admin'] },
  { label: 'Regole',    to: '/score-rules', roles: ['super_admin'] },
]

export function Layout({ user, children }: LayoutProps) {
  const { pathname } = useLocation()

  const visible = NAV.filter(n => !n.roles || hasRole(user, ...n.roles))

  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="border-b border-slate-200 bg-white px-6 py-3 flex items-center gap-6 shadow-sm">
        <span className="text-brand-700 font-bold text-lg tracking-tight">Meitaka CTI</span>
        <ul className="flex gap-1 flex-1">
          {visible.map(n => (
            <li key={n.to}>
              <Link
                to={n.to}
                className={`rounded px-3 py-1.5 text-sm font-medium transition-colors ${
                  pathname === n.to
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {n.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-3 text-sm text-slate-500">
          <span>{user.email}</span>
          <button
            onClick={() => kc.logout()}
            className="rounded border border-slate-200 px-2.5 py-1 text-xs hover:bg-slate-100"
          >
            Esci
          </button>
        </div>
      </nav>
      <main className="mx-auto max-w-screen-xl px-6 py-8">{children}</main>
    </div>
  )
}
