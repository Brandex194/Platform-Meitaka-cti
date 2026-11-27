import '@testing-library/jest-dom'

// Silence keycloak-js import in test environment
vi.mock('../lib/keycloak', () => ({
  default: { logout: vi.fn() },
  initKeycloak: vi.fn().mockResolvedValue(true),
  getToken: vi.fn().mockReturnValue('test-token'),
  getRoles: vi.fn().mockReturnValue(['analyst']),
  getTenantId: vi.fn().mockReturnValue('tenant-a'),
}))
