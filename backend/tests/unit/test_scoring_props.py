"""Property-based tests for the scoring engine using hypothesis.

Properties verified:
  1. apply_floor never lowers a score
  2. Ten Medium findings (S'=0.3) never reach Critical
  3. All scores stay in [0, 1]
  4. R_asset extra-finding contribution capped at 0.15
  5. R_tenant always in [0, 1]
"""
from hypothesis import given, settings
from hypothesis import strategies as st

from app.scoring.formulas import (
    apply_floor,
    e_exposure,
    i_impact,
    level_from_score,
    r_asset,
    r_tenant,
    s_base,
    s_ctx,
)

_unit = st.floats(min_value=0.0, max_value=1.0, allow_nan=False, allow_infinity=False)
_criticality = st.integers(min_value=1, max_value=5)
_age = st.integers(min_value=0, max_value=3650)
_domain = st.sampled_from(["cve", "ioc", "phishing", "leak"])


@given(_unit, st.booleans(), st.booleans(), st.booleans(), st.booleans())
@settings(max_examples=500)
def test_floor_never_lowers(score, is_kev, ransomware, internet, confirmed):
    result = apply_floor(score, is_kev=is_kev, kev_ransomware=ransomware,
                         internet_facing=internet, confirmed=confirmed)
    assert result >= score, f"floor lowered {score} → {result}"


@given(st.lists(_unit, min_size=0, max_size=50))
@settings(max_examples=300)
def test_r_asset_in_unit_interval(scores):
    r = r_asset(scores)
    assert 0.0 <= r <= 1.0 + 1e-9, f"r_asset={r} out of [0,1]"


@given(_unit, _unit, _criticality)
@settings(max_examples=500)
def test_s_ctx_in_unit_interval(sev, recency, crit):
    sb = s_base(sev, 0.9, recency)
    ee = e_exposure(0.7, 0.5)
    ii = i_impact(crit)
    sc = s_ctx(sb, ee, ii)
    assert 0.0 <= sc <= 1.0, f"s_ctx={sc} out of [0,1]"


def test_ten_medium_never_critical():
    """Ten findings at S'=0.3 must never become Critical."""
    result = r_asset([0.3] * 10)
    assert level_from_score(result) != "critical", f"R_asset={result} reached Critical"
    assert result < 0.70


def test_ten_medium_ceiling():
    """Spec: around 0.44, theoretical ceiling 0.45."""
    result = r_asset([0.3] * 10)
    assert result <= 0.45 + 1e-9


@given(st.dictionaries(
    st.sampled_from(["infrastructure", "leak", "phishing", "reputation"]),
    st.floats(min_value=0.0, max_value=1.0, allow_nan=False),
    min_size=0,
    max_size=4,
))
@settings(max_examples=300)
def test_r_tenant_in_unit_interval(domain_scores):
    r = r_tenant(domain_scores)
    assert 0.0 <= r <= 1.0 + 1e-9, f"r_tenant={r} out of [0,1]"
