"""Intel reports endpoint — synthesizes weekly briefings from collected data."""

from fastapi import APIRouter, Depends
from sqlalchemy import text

from app.core.rbac import get_tenant_session

router = APIRouter(tags=["intel_reports"])


@router.get("/intel-reports")
async def list_intel_reports(deps=Depends(get_tenant_session)):
    session, _ = deps

    rw = await session.execute(
        text("""
            SELECT
                to_char(date_trunc('week', published_at), 'YYYY-MM-DD') AS week_id,
                count(*) AS victim_count,
                count(DISTINCT group_name) AS group_count,
                array_agg(DISTINCT group_name) FILTER (WHERE group_name IS NOT NULL) AS actors,
                array_agg(DISTINCT victim_sector) FILTER (WHERE victim_sector IS NOT NULL) AS sectors,
                date_trunc('week', published_at) AS week_start
            FROM ransomware_posts
            WHERE published_at IS NOT NULL
              AND published_at >= now() - interval '90 days'
            GROUP BY date_trunc('week', published_at)
            ORDER BY week_start DESC
            LIMIT 8
        """)
    )

    kev = await session.execute(
        text("""
            SELECT
                k.cve_id,
                k.vendor_project,
                k.product,
                k.vulnerability_name,
                k.known_ransomware_campaign_use,
                v.cvss_base_score,
                v.retrieved_at
            FROM kev_entries k
            JOIN vulnerabilities v ON v.cve_id = k.cve_id
            WHERE v.retrieved_at >= now() - interval '90 days'
            ORDER BY v.retrieved_at DESC
            LIMIT 10
        """)
    )

    reports = []

    for r in rw.mappings():
        sectors = r["sectors"] or []
        reports.append({
            "id": f"rw-{r['week_id']}",
            "title": f"Ransomware Weekly Brief — {r['week_id']}",
            "date": r["week_id"],
            "type": "Weekly Brief",
            "tlp": "WHITE",
            "confidence": 90,
            "summary": (
                f"{r['victim_count']} vittime rilevate nella settimana del {r['week_id']} "
                f"da {r['group_count']} gruppi ransomware attivi. "
                f"Settori colpiti: {', '.join(sectors[:5]) if sectors else 'N/A'}."
            ),
            "iocs": [],
            "mitre": ["T1486", "T1489"],
            "affected": ", ".join(sectors[:5]) if sectors else "Vari settori",
        })

    for k in kev.mappings():
        reports.append({
            "id": f"kev-{k['cve_id']}",
            "title": f"KEV Alert: {k['cve_id']} — {k['vulnerability_name'] or k['product']}",
            "date": str(k["retrieved_at"])[:10],
            "type": "Vulnerability",
            "tlp": "GREEN",
            "confidence": 100,
            "summary": (
                f"{k['cve_id']} ({k['vendor_project']} {k['product']}) aggiunto al CISA KEV. "
                f"CVSS: {k['cvss_base_score'] or 'N/A'}. "
                f"Uso in campagne ransomware: {k['known_ransomware_campaign_use'] or 'No'}."
            ),
            "iocs": [],
            "mitre": ["T1203", "T1068"],
            "affected": f"{k['vendor_project']} {k['product']}",
        })

    reports.sort(key=lambda r: r["date"], reverse=True)
    return reports[:20]
