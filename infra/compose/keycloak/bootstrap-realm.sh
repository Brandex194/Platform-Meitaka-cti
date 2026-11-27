#!/usr/bin/env bash
# Bootstrap demo users after Keycloak starts.
# Passwords come from environment variables — never hardcoded.
# Run: docker compose exec keycloak /opt/keycloak/bin/bootstrap-realm.sh
set -euo pipefail

KC_URL="${KC_URL:-http://localhost:8080}"
REALM="meitaka"
CLIENT_ID="meitaka-api"

# Obtain admin token
TOKEN=$(curl -sf -X POST \
  "${KC_URL}/realms/master/protocol/openid-connect/token" \
  -d "grant_type=password&client_id=admin-cli&username=${KEYCLOAK_ADMIN}&password=${KEYCLOAK_ADMIN_PASSWORD}" \
  | python3 -c "import sys,json; print(json.load(sys.stdin)['access_token'])")

_patch_user_password() {
  local username="$1" password="$2"
  local uid
  uid=$(curl -sf -H "Authorization: Bearer ${TOKEN}" \
    "${KC_URL}/admin/realms/${REALM}/users?username=${username}" \
    | python3 -c "import sys,json; print(json.load(sys.stdin)[0]['id'])")
  curl -sf -X PUT \
    -H "Authorization: Bearer ${TOKEN}" \
    -H "Content-Type: application/json" \
    "${KC_URL}/admin/realms/${REALM}/users/${uid}/reset-password" \
    -d "{\"type\":\"password\",\"value\":\"${password}\",\"temporary\":false}"
  echo "Updated password for ${username}"
}

_patch_user_password "demo-super-admin"  "${DEMO_SUPER_ADMIN_PASSWORD:?}"
_patch_user_password "demo-tenant-admin" "${DEMO_TENANT_ADMIN_PASSWORD:?}"
_patch_user_password "demo-analyst"      "${DEMO_ANALYST_PASSWORD:?}"
_patch_user_password "demo-viewer"       "${DEMO_VIEWER_PASSWORD:?}"
_patch_user_password "demo-api-user"     "${DEMO_API_USER_PASSWORD:?}"

echo "Bootstrap complete."
