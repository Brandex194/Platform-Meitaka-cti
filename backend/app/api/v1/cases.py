"""Cases API — CRUD, SLA, graph, report, integrations."""

from __future__ import annotations

import logging
import os
from datetime import UTC, datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from fastapi.responses import HTMLResponse
from jinja2 import Environment, FileSystemLoader
from sqlalchemy import text

from app.core.rbac import get_tenant_session, require_tenant_roles
from app.core.sla import deadline, hours_remaining, sla_state

log = logging.getLogger(__name__)

_TEMPLATE_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "templates")
_jinja = Environment(loader=FileSystemLoader(_TEMPLATE_DIR), autoescape=True)

router = APIRouter(tags=["cases"])


# ---------------------------------------------------------------------------
# CRUD
# ---------------------------------------------------------------------------


@router.get("/cases")
async def list_cases(
    status: str | None = Query(None),
    deps=Depends(get_tenant_session),
):
    session, user = deps
    q = "SELECT * FROM cases"
    params: dict = {}
    if status:
        q += " WHERE status = :status"
        params["status"] = status
    q += " ORDER BY created_at DESC LIMIT 100"
    rows = await session.execute(text(q), params)
    cases = [dict(r) for r in rows.mappings()]
    # Annotate SLA state
    for c in cases:
        c["sla_state"] = sla_state(c.get("deadline_at"), c.get("closed_at"))
    return cases


@router.post("/cases", status_code=status.HTTP_201_CREATED)
async def create_case(
    body: dict,
    deps=Depends(get_tenant_session),
    _roles=Depends(require_tenant_roles("analyst", "tenant_admin", "super_admin")),
):
    session, user = deps
    tid = user.effective_tenant_id
    title = body.get("title", "").strip()
    if not title:
        raise HTTPException(status_code=422, detail="title required")
    level = body.get("level")

    # Load SLA config from tenant
    row = await session.execute(
        text("SELECT sla_config FROM tenants WHERE id = :tid::uuid"),
        {"tid": tid},
    )
    sla_cfg = (row.mappings().one_or_none() or {}).get("sla_config") or {}

    dl = deadline(datetime.now(tz=UTC), level or "medium", sla_cfg) if level else None

    result = await session.execute(
        text("""
            INSERT INTO cases (tenant_id, title, status, level, description, deadline_at)
            VALUES (:tid::uuid, :title, 'open', :level, :desc, :dl)
            RETURNING *
        """),
        {"tid": tid, "title": title, "level": level, "desc": body.get("description"), "dl": dl},
    )
    await session.commit()
    row = dict(result.mappings().one())
    row["sla_state"] = sla_state(row.get("deadline_at"), None)
    return row


@router.get("/cases/{case_id}")
async def get_case(case_id: str, deps=Depends(get_tenant_session)):
    session, _ = deps
    row = await session.execute(
        text("SELECT * FROM cases WHERE id = :id::uuid"),
        {"id": case_id},
    )
    c = row.mappings().one_or_none()
    if c is None:
        raise HTTPException(status_code=404, detail="Case not found")
    result = dict(c)
    result["sla_state"] = sla_state(result.get("deadline_at"), result.get("closed_at"))
    result["hours_remaining"] = hours_remaining(result.get("deadline_at"))
    return result


@router.patch("/cases/{case_id}")
async def update_case(
    case_id: str,
    body: dict,
    deps=Depends(get_tenant_session),
    _roles=Depends(require_tenant_roles("analyst", "tenant_admin", "super_admin")),
):
    session, _ = deps
    allowed = {"title", "status", "description", "level", "assignee_id"}
    updates = {k: v for k, v in body.items() if k in allowed}
    if not updates:
        raise HTTPException(status_code=422, detail="No valid fields to update")

    sets = ", ".join(f"{k} = :{k}" for k in updates)
    updates["case_id"] = case_id
    if "status" in updates and updates["status"] in ("resolved", "closed"):
        sets += ", closed_at = now()"

    await session.execute(
        text(f"UPDATE cases SET {sets}, updated_at = now() WHERE id = :case_id::uuid"),
        updates,
    )
    await session.commit()
    return await get_case(case_id, deps)


# ---------------------------------------------------------------------------
# Case findings link
# ---------------------------------------------------------------------------


@router.post("/cases/{case_id}/findings/{finding_id}", status_code=204)
async def add_finding(
    case_id: str,
    finding_id: str,
    deps=Depends(get_tenant_session),
    _roles=Depends(require_tenant_roles("analyst", "tenant_admin", "super_admin")),
):
    session, _ = deps
    await session.execute(
        text(
            "INSERT INTO case_findings (case_id, finding_id) VALUES (:cid::uuid, :fid::uuid) ON CONFLICT DO NOTHING"
        ),
        {"cid": case_id, "fid": finding_id},
    )
    await session.commit()


@router.delete("/cases/{case_id}/findings/{finding_id}", status_code=204)
async def remove_finding(
    case_id: str,
    finding_id: str,
    deps=Depends(get_tenant_session),
    _roles=Depends(require_tenant_roles("analyst", "tenant_admin", "super_admin")),
):
    session, _ = deps
    await session.execute(
        text("DELETE FROM case_findings WHERE case_id = :cid::uuid AND finding_id = :fid::uuid"),
        {"cid": case_id, "fid": finding_id},
    )
    await session.commit()


# ---------------------------------------------------------------------------
# Notes
# ---------------------------------------------------------------------------


@router.post("/cases/{case_id}/notes", status_code=201)
async def add_note(
    case_id: str,
    body: dict,
    deps=Depends(get_tenant_session),
    _roles=Depends(require_tenant_roles("analyst", "tenant_admin", "super_admin")),
):
    session, user = deps
    text_body = body.get("body", "").strip()
    if not text_body:
        raise HTTPException(status_code=422, detail="body required")
    result = await session.execute(
        text(
            "INSERT INTO case_notes (case_id, author_id, body) VALUES (:cid::uuid, :aid, :body) RETURNING *"
        ),
        {"cid": case_id, "aid": user.sub, "body": text_body},
    )
    await session.commit()
    return dict(result.mappings().one())


# ---------------------------------------------------------------------------
# Attack graph (Cytoscape.js format)
# ---------------------------------------------------------------------------


@router.get("/cases/{case_id}/graph")
async def case_graph(case_id: str, deps=Depends(get_tenant_session)):
    """Return nodes and edges for Cytoscape.js.

    Every edge must carry a source_ref — findings without sources are excluded.
    """
    session, _ = deps
    rows = await session.execute(
        text("""
            SELECT f.id, f.sources, f.level, a.id AS asset_id, a.name AS asset_name
            FROM case_findings cf
            JOIN findings f ON f.id = cf.finding_id
            JOIN assets a ON a.id = f.asset_id
            WHERE cf.case_id = :cid::uuid
        """),
        {"cid": case_id},
    )
    findings = rows.mappings().all()

    nodes: list[dict] = []
    edges: list[dict] = []
    seen_nodes: set[str] = set()

    def _add_node(node_id: str, label: str, ntype: str):
        if node_id not in seen_nodes:
            nodes.append({"data": {"id": node_id, "label": label, "type": ntype}})
            seen_nodes.add(node_id)

    for f in findings:
        sources = f["sources"] or []
        if not sources:
            # Skip: no source → no edge (enforced by test)
            continue

        asset_node = f"asset-{f['asset_id']}"
        _add_node(asset_node, f["asset_name"], "asset")

        for src in sources:
            ioc_id = src.get("id") or src.get("url") or ""
            ioc_type = src.get("type", "ioc")
            source_url = src.get("url")

            if not ioc_id:
                continue

            ioc_node = f"{ioc_type}-{ioc_id}"
            _add_node(ioc_node, ioc_id, ioc_type)

            edge_id = f"e-{f['id']}-{ioc_node}"
            edges.append(
                {
                    "data": {
                        "id": edge_id,
                        "source": ioc_node,
                        "target": asset_node,
                        "label": "affects",
                        "source_ref": f"{ioc_type}:{ioc_id}",
                        "source_url": source_url,
                        "finding_level": f["level"],
                    },
                }
            )

    return {"nodes": nodes, "edges": edges}


# ---------------------------------------------------------------------------
# Report (HTML + PDF)
# ---------------------------------------------------------------------------


@router.get("/cases/{case_id}/report")
async def case_report(
    case_id: str,
    fmt: Literal["html", "pdf"] = Query("html"),
    deps=Depends(get_tenant_session),
):
    session, _ = deps
    case_row = await session.execute(
        text("SELECT * FROM cases WHERE id = :id::uuid"), {"id": case_id}
    )
    case = case_row.mappings().one_or_none()
    if case is None:
        raise HTTPException(status_code=404, detail="Case not found")

    findings_rows = await session.execute(
        text("""
            SELECT f.id, f.sources, f.level
            FROM case_findings cf
            JOIN findings f ON f.id = cf.finding_id
            WHERE cf.case_id = :cid::uuid
            ORDER BY f.created_at DESC
        """),
        {"cid": case_id},
    )
    findings = [dict(r) for r in findings_rows.mappings()]

    # Validate: every finding must have at least one source
    for f in findings:
        if not f.get("sources"):
            raise HTTPException(status_code=500, detail=f"Finding {f['id']} has no sources")

    notes_rows = await session.execute(
        text("SELECT * FROM case_notes WHERE case_id = :cid::uuid ORDER BY created_at"),
        {"cid": case_id},
    )
    notes = [dict(r) for r in notes_rows.mappings()]

    case_dict = dict(case)
    _now = datetime.now(tz=UTC)
    sla = sla_state(case_dict.get("deadline_at"), case_dict.get("closed_at"), now=_now)
    hrs = hours_remaining(case_dict.get("deadline_at"), now=_now)

    template = _jinja.get_template("case_report.html")
    html = template.render(
        case=case_dict,
        findings=findings,
        notes=notes,
        sla_state=sla,
        hours_remaining=hrs,
        generated_at=_now.strftime("%Y-%m-%d %H:%M UTC"),
    )

    if fmt == "html":
        return HTMLResponse(content=html)

    # PDF via WeasyPrint
    try:
        from weasyprint import HTML as WH

        pdf_bytes = WH(string=html).write_pdf()
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="case-{case_id}.pdf"'},
        )
    except Exception as exc:
        log.exception("WeasyPrint failed")
        raise HTTPException(status_code=500, detail="PDF generation failed") from exc


# ---------------------------------------------------------------------------
# STIX export
# ---------------------------------------------------------------------------


@router.get("/cases/{case_id}/stix")
async def export_stix(case_id: str, deps=Depends(get_tenant_session)):
    session, _ = deps
    case_row = await session.execute(
        text("SELECT title FROM cases WHERE id = :id::uuid"), {"id": case_id}
    )
    case = case_row.mappings().one_or_none()
    if case is None:
        raise HTTPException(status_code=404, detail="Case not found")

    findings_rows = await session.execute(
        text("""
            SELECT f.id, f.sources, f.level
            FROM case_findings cf
            JOIN findings f ON f.id = cf.finding_id
            WHERE cf.case_id = :cid::uuid
        """),
        {"cid": case_id},
    )
    findings = [dict(r) for r in findings_rows.mappings()]

    from app.integrations.stix_export import export_case_bundle

    bundle = export_case_bundle(case_id, case["title"], findings)

    return Response(
        content=bundle.serialize(pretty=True),
        media_type="application/stix+json",
        headers={"Content-Disposition": f'attachment; filename="case-{case_id}.stix.json"'},
    )
