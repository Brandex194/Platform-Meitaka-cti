from fastapi import APIRouter, Depends
from sqlalchemy import text

from app.core.rbac import get_tenant_session

router = APIRouter(tags=["graph"])


@router.get("/graph")
async def get_knowledge_graph(deps=Depends(get_tenant_session)):
    session, _ = deps

    links = await session.execute(
        text("""
            SELECT group_name, victim_sector, count(*) AS weight
            FROM ransomware_posts
            WHERE group_name IS NOT NULL AND victim_sector IS NOT NULL
            GROUP BY group_name, victim_sector
            ORDER BY weight DESC
            LIMIT 200
        """)
    )

    ioc_rows = await session.execute(
        text("""
            SELECT ioc_type, count(*) AS cnt
            FROM public_iocs
            GROUP BY ioc_type
        """)
    )

    nodes: dict = {}
    edges = []

    for r in links.mappings():
        gid = f"group:{r['group_name']}"
        sid = f"sector:{r['victim_sector']}"
        if gid not in nodes:
            nodes[gid] = {"id": gid, "type": "group", "label": r["group_name"], "count": 0}
        if sid not in nodes:
            nodes[sid] = {"id": sid, "type": "sector", "label": r["victim_sector"], "count": 0}
        nodes[gid]["count"] += r["weight"]
        edges.append({"source": gid, "target": sid, "weight": r["weight"]})

    for r in ioc_rows.mappings():
        tid = f"ioc:{r['ioc_type']}"
        nodes[tid] = {"id": tid, "type": "ioc_type", "label": r["ioc_type"], "count": r["cnt"]}

    return {"nodes": list(nodes.values()), "edges": edges}
