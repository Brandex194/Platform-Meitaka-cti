"""ATT&CK technique matrix — reads from global attack_techniques table."""

from fastapi import APIRouter, Depends
from sqlalchemy import text

from app.core.rbac import get_tenant_session

router = APIRouter(tags=["attack"])

TACTICS_ORDER = [
    "initial-access",
    "execution",
    "persistence",
    "privilege-escalation",
    "defense-evasion",
    "credential-access",
    "discovery",
    "lateral-movement",
    "collection",
    "command-and-control",
    "exfiltration",
    "impact",
]

TACTIC_LABELS = {
    "initial-access": "Initial Access",
    "execution": "Execution",
    "persistence": "Persistence",
    "privilege-escalation": "Privilege Escalation",
    "defense-evasion": "Defense Evasion",
    "credential-access": "Credential Access",
    "discovery": "Discovery",
    "lateral-movement": "Lateral Movement",
    "collection": "Collection",
    "command-and-control": "Command & Control",
    "exfiltration": "Exfiltration",
    "impact": "Impact",
}


@router.get("/attack/techniques")
async def list_attack_techniques(deps=Depends(get_tenant_session)):
    session, _ = deps
    rows = await session.execute(
        text("""
            SELECT technique_id, name, tactics
            FROM attack_techniques
            ORDER BY technique_id
        """)
    )
    techniques = [dict(r) for r in rows.mappings()]

    # Group by tactic
    by_tactic: dict[str, list] = {t: [] for t in TACTICS_ORDER}
    for tech in techniques:
        for tac in tech.get("tactics") or []:
            slug = tac.lower().replace(" ", "-")
            if slug in by_tactic:
                by_tactic[slug].append(
                    {
                        "id": tech["technique_id"],
                        "name": tech["name"],
                    }
                )

    return {
        "tactics": [
            {"id": t, "label": TACTIC_LABELS[t], "techniques": by_tactic[t]} for t in TACTICS_ORDER
        ],
        "total": len(techniques),
    }


@router.get("/attack/coverage")
async def attack_coverage(deps=Depends(get_tenant_session)):
    """Techniques seen in IOC sightings for this tenant (heat coverage)."""
    session, _ = deps
    # Count sightings per technique via STIX source reference
    rows = await session.execute(
        text("""
            SELECT at.technique_id, count(s.id) AS sightings
            FROM attack_techniques at
            LEFT JOIN ioc_sightings s ON s.source_url ILIKE '%' || at.technique_id || '%'
            GROUP BY at.technique_id
            HAVING count(s.id) > 0
        """)
    )
    return {r["technique_id"]: r["sightings"] for r in rows.mappings()}
