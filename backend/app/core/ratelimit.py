"""Per-tenant Redis token bucket rate limiter.

Token bucket: capacity = BURST, refill rate = RATE tokens/second.
Uses a Lua script for atomic check-and-decrement.
"""
import time

import redis.asyncio as aioredis
from fastapi import Depends, HTTPException, Request, status

from app.core.config import settings

RATE = 60        # tokens refilled per minute
BURST = 20       # max burst (bucket capacity)
API_USER_RATE = 20
API_USER_BURST = 5

_LUA = """
local key = KEYS[1]
local capacity = tonumber(ARGV[1])
local rate = tonumber(ARGV[2])
local now = tonumber(ARGV[3])

local data = redis.call('HMGET', key, 'tokens', 'ts')
local tokens = tonumber(data[1]) or capacity
local ts = tonumber(data[2]) or now

local delta = math.max(0, now - ts)
tokens = math.min(capacity, tokens + delta * (rate / 60))

if tokens < 1 then
    redis.call('HSET', key, 'tokens', tokens, 'ts', now)
    redis.call('EXPIRE', key, 120)
    return 0
end

tokens = tokens - 1
redis.call('HSET', key, 'tokens', tokens, 'ts', now)
redis.call('EXPIRE', key, 120)
return 1
"""

_pool: aioredis.Redis | None = None


def _redis() -> aioredis.Redis:
    global _pool
    if _pool is None:
        _pool = aioredis.from_url(settings.redis_url, decode_responses=True)
    return _pool


async def check_rate_limit(request: Request) -> None:
    """FastAPI dependency — raises 429 if tenant bucket is exhausted."""
    from app.core.auth import get_current_user
    from fastapi.security import HTTPBearer

    # Only apply after auth; skip health check
    if request.url.path.startswith("/api/v1/health"):
        return

    try:
        bearer = HTTPBearer(auto_error=False)
        creds = await bearer(request)
        if creds is None:
            return
        user = await get_current_user(creds)
    except Exception:
        return  # auth errors handled by endpoint dependencies

    tid = user.effective_tenant_id or user.sub
    is_api_user = user.has_role("api_user")
    capacity = API_USER_BURST if is_api_user else BURST
    rate = API_USER_RATE if is_api_user else RATE

    r = _redis()
    allowed = await r.eval(_LUA, 1, f"rate:{tid}", capacity, rate, time.time())
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Rate limit exceeded",
            headers={"Retry-After": "60"},
        )
