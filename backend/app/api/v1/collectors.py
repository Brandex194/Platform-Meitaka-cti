"""Collector management — Super Admin only.

Keys are write-only: API never returns the plaintext, only the last 4 chars.
"""
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import text

from app.core.crypto import encrypt, last4
from app.core.rbac import require_roles
from app.db.session import AsyncSession, get_session

router = APIRouter(prefix="/collectors", tags=["collectors"])
_super_admin = require_roles("super_admin")


class KeyWrite(BaseModel):
    key_name: str
    value: str


class CollectorInfo(BaseModel):
    name: str
    enabled: bool
    mode: str       # live | fixture | disabled
    missing_keys: list[str]
    keys: list[dict]  # [{"name": ..., "last4": ...}]


@router.get("", response_model=list[CollectorInfo])
async def list_collectors(
    _user=Depends(_super_admin),
    session: AsyncSession = Depends(get_session),
):
    # Import collectors to populate registry
    import app.collectors.kev  # noqa: F401
    import app.collectors.nvd  # noqa: F401
    import app.collectors.epss  # noqa: F401
    import app.collectors.attack  # noqa: F401
    import app.collectors.urlhaus  # noqa: F401
    import app.collectors.threatfox  # noqa: F401
    import app.collectors.phishunt  # noqa: F401
    import app.collectors.ransomware_live  # noqa: F401
    import app.collectors.lookalike  # noqa: F401
    import app.collectors.hibp  # noqa: F401
    from app.collectors.base import get_all
    from app.core.crypto import decrypt

    # Fetch stored key names per collector
    rows = await session.execute(
        text("SELECT name, key_name, key_last4 FROM collector_configs")
    )
    stored: dict[str, list[dict]] = {}
    for r in rows.mappings():
        stored.setdefault(r["name"], []).append({"name": r["key_name"], "last4": r["key_last4"]})

    result = []
    for c in get_all():
        keys_present = {k["name"] for k in stored.get(c.name, [])}
        missing = [k for k in c.required_keys if k not in keys_present]
        if c.name == "hibp" and missing:
            mode = "fixture"
        elif missing:
            mode = "disabled"
        else:
            mode = "live"
        result.append(CollectorInfo(
            name=c.name,
            enabled=not bool(missing),
            mode=mode,
            missing_keys=missing,
            keys=stored.get(c.name, []),
        ))
    return result


@router.put("/{collector_name}/key", status_code=status.HTTP_204_NO_CONTENT)
async def set_collector_key(
    collector_name: str,
    body: KeyWrite,
    _user=Depends(_super_admin),
    session: AsyncSession = Depends(get_session),
):
    encrypted = encrypt(body.value)
    l4 = last4(body.value)
    await session.execute(
        text("""
            INSERT INTO collector_configs (name, key_name, encrypted_value, key_last4)
            VALUES (:name, :kn, :ev, :l4)
            ON CONFLICT (name, key_name) DO UPDATE SET
              encrypted_value = EXCLUDED.encrypted_value,
              key_last4 = EXCLUDED.key_last4
        """),
        {"name": collector_name, "kn": body.key_name, "ev": encrypted, "l4": l4},
    )
    # audit: never log the key value
    await session.execute(
        text("INSERT INTO audit_log (actor_id, action, entity_type, metadata) VALUES (:a, 'key_set', 'collector', :m)"),
        {"a": _user.sub, "m": f'{{"collector": "{collector_name}", "key": "{body.key_name}"}}'},
    )
    await session.commit()
