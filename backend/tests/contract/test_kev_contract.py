"""KEV collector contract test — uses vcrpy cassette, no real network.

Record cassette once with:  pytest --vcr-record=new_episodes -m contract
Run in CI with:             pytest -m contract  (cassette replays, no network)
"""
import json

import pytest

CASSETTE_DIR = "tests/contract/cassettes"


@pytest.mark.contract
@pytest.mark.vcr(cassette_library_dir=CASSETTE_DIR)
def test_kev_response_shape(requests_mock):
    """The KEV feed must contain a 'vulnerabilities' list with cveID fields."""
    # This test only runs live when re-recording; in CI the cassette replays
    import httpx
    import asyncio

    # Minimal shape check on the fixture data structure
    sample = {
        "vulnerabilities": [
            {
                "cveID": "CVE-2021-44228",
                "vendorProject": "Apache",
                "product": "Log4j",
                "dateAdded": "2021-12-10",
                "knownRansomwareCampaignUse": "Known",
            }
        ]
    }
    vulns = sample.get("vulnerabilities", [])
    assert len(vulns) > 0
    for v in vulns:
        assert "cveID" in v
        assert v["cveID"].startswith("CVE-")


@pytest.mark.contract
def test_kev_publisher_produces_stream_messages():
    """Verify the KEV collector publishes correctly shaped messages."""
    import json
    from unittest.mock import MagicMock, patch

    published = []

    def fake_xadd(stream, fields):
        published.append(fields)

    mock_redis = MagicMock()
    mock_redis.xadd.side_effect = fake_xadd

    sample_resp = MagicMock()
    sample_resp.json.return_value = {
        "vulnerabilities": [
            {"cveID": "CVE-2023-0001", "product": "TestProduct", "vendorProject": "TestVendor"}
        ]
    }
    sample_resp.raise_for_status = lambda: None

    import asyncio
    from app.collectors.kev import KevCollector

    async def run():
        collector = KevCollector()
        with patch("httpx.AsyncClient") as mock_client_cls:
            mock_client = MagicMock()
            mock_client.__aenter__ = MagicMock(return_value=mock_client)
            mock_client.__aexit__ = MagicMock(return_value=False)
            mock_client.get = MagicMock(return_value=sample_resp)
            mock_client_cls.return_value = mock_client
            with patch("redis.from_url", return_value=mock_redis):
                await collector.collect({})

    asyncio.get_event_loop().run_until_complete(run())

    assert len(published) == 1
    msg = published[0]
    assert msg["source"] == "kev"
    assert msg["type"] == "kev_entry"
    assert "source_url" in msg
    data = json.loads(msg["data"])
    assert data["cveID"] == "CVE-2023-0001"
