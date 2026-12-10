"""MISP integration — read events and push IOC findings as MISP events.

Security: API key never logged or returned; SSL verify configurable per instance.
Tests:    unit tests use fixture responses; live tests run with -m live.
"""

from __future__ import annotations

import logging

import httpx

log = logging.getLogger(__name__)


class MispClient:
    """Minimal MISP HTTP client (no pymisp dependency to keep install light).

    Args:
        url:      MISP base URL, e.g. http://misp:80
        api_key:  MISP auth key (never logged)
        verify:   SSL verification (False for local Docker instance)
    """

    def __init__(self, url: str, api_key: str, verify: bool = False):
        self._url = url.rstrip("/")
        self._key = api_key
        self._verify = verify

    def _headers(self) -> dict:
        return {
            "Authorization": self._key,
            "Content-Type": "application/json",
            "Accept": "application/json",
        }

    async def get_events(self, limit: int = 50) -> list[dict]:
        """Return up to `limit` recent MISP events (sanitised)."""
        async with httpx.AsyncClient(verify=self._verify, timeout=15.0) as http:
            resp = await http.get(
                f"{self._url}/events/index/limit:{limit}",
                headers=self._headers(),
            )
        if resp.status_code != 200:
            log.warning("MISP GET events returned %s", resp.status_code)
            return []
        # Strip auth artefacts before returning
        return [_sanitise_event(e) for e in (resp.json() or [])]

    async def push_event(self, event_payload: dict) -> dict:
        """Push a new event to MISP. Returns the created event id."""
        async with httpx.AsyncClient(verify=self._verify, timeout=15.0) as http:
            resp = await http.post(
                f"{self._url}/events/add",
                headers=self._headers(),
                json={"Event": event_payload},
            )
        resp.raise_for_status()
        body = resp.json()
        event = body.get("Event", body)
        return {"id": event.get("id"), "uuid": event.get("uuid")}

    async def get_event(self, event_id: str) -> dict:
        """Return a single MISP event."""
        async with httpx.AsyncClient(verify=self._verify, timeout=15.0) as http:
            resp = await http.get(
                f"{self._url}/events/view/{event_id}",
                headers=self._headers(),
            )
        resp.raise_for_status()
        event = resp.json().get("Event", resp.json())
        return _sanitise_event(event)


def _sanitise_event(e: dict) -> dict:
    """Remove keys that could expose internal credentials or infra details."""
    drop = {"orgc_id", "org_id", "sharing_group_id", "SharingGroup"}
    return {k: v for k, v in e.items() if k not in drop}


def build_misp_event(case_title: str, findings: list[dict], tenant_id: str) -> dict:
    """Build a MISP event payload from a case's findings.

    Each attribute requires at least one source; raises if sources are empty.
    """
    attributes = []
    for f in findings:
        sources = f.get("sources", [])
        if not sources:
            raise ValueError(f"Finding {f.get('id')} has no sources — cannot build MISP attribute")
        for src in sources:
            ioc_id = src.get("id", "")
            ioc_type = src.get("type", "other")
            misp_type = _ioc_type_to_misp(ioc_type)
            if ioc_id:
                attributes.append(
                    {
                        "type": misp_type,
                        "value": ioc_id,
                        "comment": f"source:{ioc_type} tenant:{tenant_id}",
                        "to_ids": True,
                    }
                )
    return {
        "info": case_title,
        "distribution": 0,
        "threat_level_id": 2,
        "analysis": 1,
        "Attribute": attributes,
    }


def _ioc_type_to_misp(ioc_type: str) -> str:
    return {
        "ip": "ip-dst",
        "domain": "domain",
        "url": "url",
        "hash": "md5",
        "email": "email-src",
    }.get(ioc_type, "other")
