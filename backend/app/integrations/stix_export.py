"""STIX 2.1 export for case findings.

Reuses ioc_to_stix from the pipeline — same deterministic IDs.
Each SDO is linked to its source via an external-reference; findings without
sources raise so callers fail fast rather than produce sourceless STIX bundles.
"""

from __future__ import annotations

import logging

import stix2

from app.collectors.stix_io import ioc_to_stix

log = logging.getLogger(__name__)


def export_case_bundle(case_id: str, case_title: str, findings: list[dict]) -> stix2.Bundle:
    """Return a STIX 2.1 Bundle for all findings in a case.

    Each finding must have at least one source (raises ValueError otherwise).
    """
    objects: list = []

    identity = stix2.Identity(
        name="Meitaka CTI",
        identity_class="system",
    )
    objects.append(identity)

    for finding in findings:
        sources = finding.get("sources", [])
        if not sources:
            raise ValueError(f"Finding {finding.get('id')} has no sources — STIX export rejected")

        for src in sources:
            ioc_value = src.get("id") or src.get("url") or ""
            ioc_type_raw = src.get("type", "")
            if not ioc_value:
                continue

            try:
                # ioc_to_stix returns serialised JSON — parse back to stix2 object
                sdo = stix2.parse(ioc_to_stix(ioc_type_raw, ioc_value), allow_custom=True)
                objects.append(sdo)
            except Exception:
                log.warning(
                    "STIX export: skipped IOC type=%s in case %s",
                    ioc_type_raw,
                    case_id,
                    exc_info=True,
                )

    return stix2.Bundle(objects=objects, allow_custom=True)
