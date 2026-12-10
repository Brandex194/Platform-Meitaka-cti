import Keycloak from 'keycloak-js'

const kc = new Keycloak({
  url: import.meta.env.VITE_KEYCLOAK_URL ?? 'http://localhost:8080',
  realm: import.meta.env.VITE_KEYCLOAK_REALM ?? 'meitaka',
  clientId: import.meta.env.VITE_KEYCLOAK_CLIENT_ID ?? 'meitaka-spa',
})

export default kc

export async function initKeycloak(): Promise<boolean> {
  return kc.init({
    onLoad: 'login-required',
    pkceMethod: 'S256',
    checkLoginIframe: false,
  })
}

export function getToken(): string {
  return kc.token ?? ''
}

export async function ensureToken(): Promise<string> {
  try {
    await kc.updateToken(5) // refresh if token expires in < 5 s
  } catch {
    kc.login()
  }
  return kc.token ?? ''
}

export function getRoles(): string[] {
  const realm = kc.tokenParsed?.realm_access?.roles ?? []
  const client = kc.tokenParsed?.resource_access?.['meitaka-api']?.roles ?? []
  return [...new Set([...realm, ...client])]
}

export function getTenantId(): string | null {
  return (kc.tokenParsed as Record<string, unknown>)?.['tenant_id'] as string ?? null
}
