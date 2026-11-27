"""Unit tests for pipeline/normalize.py — pure functions, no I/O."""
import pytest

from app.pipeline.normalize import normalize_ioc, refang, normalize_domain, normalize_url, detect_ioc_type


class TestRefang:
    def test_hxxp_to_http(self):
        assert refang("hxxp://evil.com") == "http://evil.com"

    def test_hxxps_to_https(self):
        assert refang("hxxps://evil.com") == "https://evil.com"

    def test_bracket_dot(self):
        assert refang("evil[.]com") == "evil.com"

    def test_bracket_colon(self):
        assert refang("http[:]//evil.com") == "http://evil.com"

    def test_no_change_needed(self):
        assert refang("http://example.com") == "http://example.com"

    def test_mixed(self):
        assert refang("hxxps://evil[.]com/path") == "https://evil.com/path"


class TestNormalizeDomain:
    def test_lowercase(self):
        assert normalize_domain("EVIL.COM") == "evil.com"

    def test_trailing_dot(self):
        assert normalize_domain("evil.com.") == "evil.com"

    def test_punycode(self):
        # ASCII domain unchanged
        assert normalize_domain("example.com") == "example.com"

    def test_idempotent(self):
        d = "example.com"
        assert normalize_domain(normalize_domain(d)) == normalize_domain(d)


class TestNormalizeUrl:
    def test_strips_trailing_slash(self):
        assert normalize_url("https://evil.com/path/") == "https://evil.com/path"

    def test_root_path_kept(self):
        result = normalize_url("https://evil.com")
        assert result.endswith("evil.com") or result.endswith("evil.com/")

    def test_lowercase_host(self):
        assert "EVIL" not in normalize_url("https://EVIL.COM/path")

    def test_strips_default_https_port(self):
        assert ":443" not in normalize_url("https://evil.com:443/path")

    def test_strips_default_http_port(self):
        assert ":80" not in normalize_url("http://evil.com:80/path")

    def test_keeps_nonstandard_port(self):
        assert ":8080" in normalize_url("https://evil.com:8080/path")

    def test_refangs_input(self):
        result = normalize_url("hxxps://evil[.]com/path")
        assert "hxxp" not in result
        assert "[" not in result


class TestNormalizeIoc:
    def test_md5_lowercase(self):
        assert normalize_ioc("md5", "AABBCC112233AABBCC112233AABBCC11") == "aabbcc112233aabbcc112233aabbcc11"

    def test_sha256_lowercase(self):
        h = "A" * 64
        assert normalize_ioc("sha256", h) == h.lower()

    def test_domain_normalized(self):
        assert normalize_ioc("domain", "EVIL.COM.") == "evil.com"

    def test_url_normalized(self):
        result = normalize_ioc("url", "hxxps://EVIL[.]COM/Path/")
        assert "hxxp" not in result
        assert "EVIL" not in result

    def test_email_lowercase(self):
        assert normalize_ioc("email", "User@EVIL.COM") == "user@evil.com"


class TestEdgeCases:
    def test_empty_value(self):
        result = normalize_ioc("url", "")
        assert result == ""

    def test_hash_non_hex_unchanged(self):
        # Not a valid hash — should not be lowercased blindly
        value = "not-a-hash"
        assert normalize_ioc("md5", value) == "not-a-hash"

    def test_detect_md5(self):
        assert detect_ioc_type("a" * 32) == "md5"

    def test_detect_sha256(self):
        assert detect_ioc_type("a" * 64) == "sha256"

    def test_detect_url(self):
        assert detect_ioc_type("https://evil.com") == "url"

    def test_detect_ip(self):
        assert detect_ioc_type("1.2.3.4") == "ip"

    def test_detect_domain(self):
        assert detect_ioc_type("evil.com") == "domain"
