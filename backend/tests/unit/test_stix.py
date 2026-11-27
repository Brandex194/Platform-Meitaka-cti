"""STIX 2.1 round-trip tests — deterministic IDs must be preserved."""
import json

from app.collectors.stix_io import import_stix_bundle, ioc_to_stix, stix_bundle_from_iocs


def test_ioc_to_stix_has_id():
    result = json.loads(ioc_to_stix("domain", "evil.com"))
    assert result["id"].startswith("indicator--")


def test_deterministic_id_stable():
    """Same type+value must always produce the same STIX ID."""
    id1 = json.loads(ioc_to_stix("ip", "1.2.3.4"))["id"]
    id2 = json.loads(ioc_to_stix("ip", "1.2.3.4"))["id"]
    assert id1 == id2


def test_deterministic_id_different_values():
    id1 = json.loads(ioc_to_stix("ip", "1.2.3.4"))["id"]
    id2 = json.loads(ioc_to_stix("ip", "5.6.7.8"))["id"]
    assert id1 != id2


def test_bundle_round_trip():
    """Export a bundle, import it back — IDs must match."""
    iocs = [("domain", "evil.com"), ("ip", "1.2.3.4")]
    bundle_json = stix_bundle_from_iocs(iocs)

    original_ids = {json.loads(ioc_to_stix(t, v))["id"] for t, v in iocs}
    imported = import_stix_bundle(bundle_json)
    imported_ids = {obj["id"] for obj in imported}

    assert original_ids == imported_ids


def test_import_preserves_type():
    bundle_json = stix_bundle_from_iocs([("url", "https://evil.com")])
    imported = import_stix_bundle(bundle_json)
    assert all(obj["type"] == "indicator" for obj in imported)
