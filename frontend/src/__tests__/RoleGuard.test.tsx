/**
 * Role-based access guard: a Viewer must not see admin pages.
 * Tests the route guard logic via hasRole() and the Navigate redirect in App routes.
 */
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route, Navigate } from 'react-router-dom'
import { hasRole } from '../types'
import type { UserProfile } from '../types'

function GuardedRoute({ user, roles, children }: {
  user: UserProfile
  roles: string[]
  children: React.ReactNode
}) {
  return hasRole(user, ...roles)
    ? <>{children}</>
    : <Navigate to="/" replace />
}

const viewerUser: UserProfile = {
  sub: 'u1', email: 'viewer@test.com',
  roles: ['viewer'], tenant_id: 'tid-1',
}

const superAdmin: UserProfile = {
  sub: 'u2', email: 'admin@test.com',
  roles: ['super_admin'], tenant_id: null,
}

function renderAt(path: string, user: UserProfile) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<div data-testid="home">home</div>} />
        <Route
          path="/tenants"
          element={
            <GuardedRoute user={user} roles={['super_admin']}>
              <div data-testid="tenants-page">tenants</div>
            </GuardedRoute>
          }
        />
        <Route
          path="/collectors"
          element={
            <GuardedRoute user={user} roles={['super_admin', 'tenant_admin']}>
              <div data-testid="collectors-page">collectors</div>
            </GuardedRoute>
          }
        />
      </Routes>
    </MemoryRouter>,
  )
}

test('viewer is redirected away from /tenants', () => {
  renderAt('/tenants', viewerUser)
  expect(screen.getByTestId('home')).toBeInTheDocument()
  expect(screen.queryByTestId('tenants-page')).not.toBeInTheDocument()
})

test('viewer is redirected away from /collectors', () => {
  renderAt('/collectors', viewerUser)
  expect(screen.getByTestId('home')).toBeInTheDocument()
  expect(screen.queryByTestId('collectors-page')).not.toBeInTheDocument()
})

test('super_admin can access /tenants', () => {
  renderAt('/tenants', superAdmin)
  expect(screen.getByTestId('tenants-page')).toBeInTheDocument()
})

test('hasRole returns true for exact match', () => {
  expect(hasRole(superAdmin, 'super_admin')).toBe(true)
})

test('hasRole returns false for missing role', () => {
  expect(hasRole(viewerUser, 'super_admin')).toBe(false)
})

test('hasRole returns true for any matching role', () => {
  expect(hasRole(viewerUser, 'super_admin', 'viewer')).toBe(true)
})
