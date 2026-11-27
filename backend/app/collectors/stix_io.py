"""STIX 2.1 import/export.

IDs are deterministic: UUIDv5 on (type, normalized_value) so round-trips
preserve the same ID.
"""
import uuid
from datetime import datetime, timezone
from typing import Any

import stix2

_NS = uuid.UUID("00abedb4-aa42-466c-9c01-fed23315a9b7")  # project namespace


def _det_id(stix_type: str, value: str) -> str:
    return f"{stix_type}--{uuid.uuid5(_NS, value)}"


def ioc_to_stix(ioc_type: str, value: str, first_seen: datetime | None = None) -> dict[str, Any]:
    """Convert a normalised IOC to a STIX 2.1 Indicator object."""
    pattern_map = {
        "domain": f"[domain-name:value = '{value}']",
        "ip": f"[ipv4-addr:value = '{value}']",
        "url": f"[url:value = '{value}']",
        "md5": f"[file:hashes.'MD5' = '{value}']",
        "sha1": f"[file:hashes.'SHA-1' = '{value}']",
        "sha256": f"[file:hashes.'SHA-256' = '{value}']",
        "email": f"[email-message:from_ref.value = '{value}']",
    }
    pattern = pattern_map.get(ioc_type, f"[x-custom:value = '{value}']")

    indicator = stix2.Indicator(
        id=_det_id("indicator", f"{ioc_type}:{value}"),
        name=f"{ioc_type}: {value}",
        pattern=pattern,
        pattern_type="stix",
        valid_from=first_seen or datetime.now(timezone.utc),
        indicator_types=["malicious-activity"],
    )
    return indicator.serialize(pretty=False)


def stix_bundle_from_iocs(iocs: list[tuple[str, str]]) -> str:
    """Return a serialised STIX 2.1 bundle from a list of (type, value) pairs."""
    indicators = [
        stix2.parse(ioc_to_stix(t, v), allow_custom=True) for t, v in iocs
    ]
    bundle = stix2.Bundle(objects=indicators, allow_custom=True)
    return bundle.serialize(pretty=True)


def import_stix_bundle(bundle_json: str) -> list[dict[str, Any]]:
    """Parse a STIX 2.1 bundle and return a list of IOC dicts."""
    bundle = stix2.parse(bundle_json, allow_custom=True)
    results = []
    for obj in bundle.get("objects", []):
        results.append({"id": obj.get("id"), "type": obj.get("type"), "raw": obj.serialize()})
    return results
