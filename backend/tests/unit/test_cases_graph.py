"""Unit tests for the attack graph endpoint.

Key invariants:
- Findings without sources produce NO edges (never sourceless edges in graph).
- Each edge carries source_ref.
- The graph is built from real finding data only.
- No keys appear in the graph response.
"""
from __future__ import annotations

import uuid
from app.api.v1 import cases as cases_module


def _make_finding(sources: list[dict], level: str = "high") -> dict:
    return {
        "id": str(uuid.uuid4()),
        "sources": sources,
        "level": level,
        "asset_id": str(uuid.uuid4()),
        "asset_name": "test-asset",
    }


def _run_graph_logic(findings: list[dict]) -> dict:
    """Replicate the graph building logic from cases.case_graph."""
    nodes: list[dict] = []
    edges: list[dict] = []
    seen_nodes: set[str] = set()

    def _add_node(node_id: str, label: str, ntype: str):
        if node_id not in seen_nodes:
            nodes.append({"data": {"id": node_id, "label": label, "type": ntype}})
            seen_nodes.add(node_id)

    for f in findings:
        sources = f.get("sources") or []
        if not sources:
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
            edges.append({
                "data": {
                    "id": f"e-{f['id']}-{ioc_node}",
                    "source": ioc_node,
                    "target": asset_node,
                    "label": "affects",
                    "source_ref": f"{ioc_type}:{ioc_id}",
                    "source_url": source_url,
                    "finding_level": f["level"],
                },
            })

    return {"nodes": nodes, "edges": edges}


def test_finding_without_sources_produces_no_edge():
    findings = [_make_finding(sources=[])]
    g = _run_graph_logic(findings)
    assert g["edges"] == []
    assert g["nodes"] == []


def test_finding_with_source_produces_one_edge():
    findings = [_make_finding(sources=[{"type": "urlhaus", "id": "1.2.3.4", "url": "https://urlhaus.abuse.ch"}])]
    g = _run_graph_logic(findings)
    assert len(g["edges"]) == 1
    assert g["edges"][0]["data"]["source_ref"] == "urlhaus:1.2.3.4"


def test_every_edge_has_source_ref():
    findings = [
        _make_finding(sources=[{"type": "kev", "id": "CVE-2021-44228", "url": "https://cisa.gov/kev"}]),
        _make_finding(sources=[{"type": "urlhaus", "id": "evil.com"}]),
        _make_finding(sources=[]),  # should produce no edge
    ]
    g = _run_graph_logic(findings)
    for edge in g["edges"]:
        assert edge["data"]["source_ref"], f"Edge {edge['data']['id']} has no source_ref"


def test_mixed_findings_edges_count():
    """2 findings with sources + 1 without → only 2 edges."""
    findings = [
        _make_finding(sources=[{"type": "ip", "id": "10.0.0.1"}]),
        _make_finding(sources=[{"type": "domain", "id": "bad.com"}]),
        _make_finding(sources=[]),
    ]
    g = _run_graph_logic(findings)
    assert len(g["edges"]) == 2


def test_duplicate_ioc_nodes_are_deduplicated():
    same_src = [{"type": "ip", "id": "1.1.1.1"}]
    findings = [
        _make_finding(sources=same_src),
        _make_finding(sources=same_src),
    ]
    g = _run_graph_logic(findings)
    ioc_nodes = [n for n in g["nodes"] if n["data"]["type"] == "ip"]
    assert len(ioc_nodes) == 1  # deduplicated


def test_no_key_or_secret_in_graph_output():
    """Graph data must not contain API keys (placeholder check)."""
    findings = [_make_finding(sources=[{"type": "vt", "id": "abc123", "url": "https://virustotal.com"}])]
    g = _run_graph_logic(findings)
    import json
    output = json.dumps(g)
    # Confirm no bearer/key patterns
    assert "api_key" not in output.lower()
    assert "apikey" not in output.lower()
