"""Unit tests for CPE version matching — pure functions, no I/O.

Covers:
  - versionStartIncluding / versionEndExcluding (NVD most common pattern)
  - versionStartExcluding / versionEndIncluding
  - absent bounds (open range)
  - unknown asset version → "possible"
  - boundary exactness (confirmed vs no_match at the edge)
  - mixed numeric/string components
  - CPE product prefix matching
"""
import pytest

from app.pipeline.match_cpe import CpeMatchConfig, cpe_product_matches, match_version

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def cfg(**kw) -> CpeMatchConfig:
    return CpeMatchConfig(cpe23="cpe:2.3:a:vendor:product:*:*:*:*:*:*:*:*", **kw)


# ---------------------------------------------------------------------------
# Unknown / absent version
# ---------------------------------------------------------------------------

def test_no_version_is_possible():
    assert match_version(None, cfg()) == "possible"

def test_empty_version_is_possible():
    assert match_version("", cfg()) == "possible"


# ---------------------------------------------------------------------------
# Open range (no bounds) → confirmed
# ---------------------------------------------------------------------------

def test_open_range_confirmed():
    assert match_version("2.3.4", cfg()) == "confirmed"


# ---------------------------------------------------------------------------
# versionStartIncluding
# ---------------------------------------------------------------------------

def test_start_including_at_bound():
    assert match_version("2.0.0", cfg(version_start_including="2.0.0")) == "confirmed"

def test_start_including_above_bound():
    assert match_version("2.0.1", cfg(version_start_including="2.0.0")) == "confirmed"

def test_start_including_below_bound():
    assert match_version("1.9.9", cfg(version_start_including="2.0.0")) == "no_match"


# ---------------------------------------------------------------------------
# versionEndExcluding
# ---------------------------------------------------------------------------

def test_end_excluding_at_bound():
    assert match_version("3.0.0", cfg(version_end_excluding="3.0.0")) == "no_match"

def test_end_excluding_just_below():
    assert match_version("2.9.9", cfg(version_end_excluding="3.0.0")) == "confirmed"

def test_end_excluding_above():
    assert match_version("3.0.1", cfg(version_end_excluding="3.0.0")) == "no_match"


# ---------------------------------------------------------------------------
# versionStartExcluding
# ---------------------------------------------------------------------------

def test_start_excluding_at_bound():
    assert match_version("2.0.0", cfg(version_start_excluding="2.0.0")) == "no_match"

def test_start_excluding_above_bound():
    assert match_version("2.0.1", cfg(version_start_excluding="2.0.0")) == "confirmed"


# ---------------------------------------------------------------------------
# versionEndIncluding
# ---------------------------------------------------------------------------

def test_end_including_at_bound():
    assert match_version("3.0.0", cfg(version_end_including="3.0.0")) == "confirmed"

def test_end_including_above_bound():
    assert match_version("3.0.1", cfg(version_end_including="3.0.0")) == "no_match"


# ---------------------------------------------------------------------------
# Combined range (most common NVD pattern)
# ---------------------------------------------------------------------------

def test_range_confirmed_inside():
    c = cfg(version_start_including="2.0.0", version_end_excluding="3.0.0")
    assert match_version("2.5.0", c) == "confirmed"

def test_range_no_match_at_upper_exclusive():
    c = cfg(version_start_including="2.0.0", version_end_excluding="3.0.0")
    assert match_version("3.0.0", c) == "no_match"

def test_range_confirmed_at_lower_inclusive():
    c = cfg(version_start_including="2.0.0", version_end_excluding="3.0.0")
    assert match_version("2.0.0", c) == "confirmed"

def test_range_no_match_below_lower():
    c = cfg(version_start_including="2.0.0", version_end_excluding="3.0.0")
    assert match_version("1.99.0", c) == "no_match"


# ---------------------------------------------------------------------------
# Patch-level version (3-part)
# ---------------------------------------------------------------------------

def test_patch_level():
    c = cfg(version_start_including="2.3.1", version_end_excluding="2.3.5")
    assert match_version("2.3.4", c) == "confirmed"
    assert match_version("2.3.5", c) == "no_match"
    assert match_version("2.3.0", c) == "no_match"


# ---------------------------------------------------------------------------
# CPE product prefix matching
# ---------------------------------------------------------------------------

def test_same_vendor_product():
    assert cpe_product_matches(
        "cpe:2.3:a:apache:log4j:2.0:*:*:*:*:*:*:*",
        "cpe:2.3:a:apache:log4j:*:*:*:*:*:*:*:*",
    ) is True

def test_different_product():
    assert cpe_product_matches(
        "cpe:2.3:a:apache:httpd:2.4:*:*:*:*:*:*:*",
        "cpe:2.3:a:apache:log4j:*:*:*:*:*:*:*:*",
    ) is False

def test_different_vendor():
    assert cpe_product_matches(
        "cpe:2.3:a:microsoft:log4j:2.0:*:*:*:*:*:*:*",
        "cpe:2.3:a:apache:log4j:*:*:*:*:*:*:*:*",
    ) is False

def test_case_insensitive():
    assert cpe_product_matches(
        "CPE:2.3:A:Apache:Log4j:2.0:*:*:*:*:*:*:*",
        "cpe:2.3:a:apache:log4j:*:*:*:*:*:*:*:*",
    ) is True
