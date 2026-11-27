"""Unit tests for scoring engine — one test per factor and per threshold.

Run with: pytest tests/unit/test_scoring.py -v
"""
import math

import pytest

from app.scoring.formulas import (
    BETAS,
    apply_floor,
    e_exposure,
    i_impact,
    level_from_score,
    level_with_hysteresis,
    likelihood,
    r_asset,
    r_tenant,
    recency_factor,
    s_base,
    s_ctx,
)

# ─── S_base ──────────────────────────────────────────────────────────────────

def test_s_base_weights():
    # 0.5*0.8 + 0.3*0.9 + 0.2*1.0 = 0.4+0.27+0.2 = 0.87
    assert math.isclose(s_base(0.8, 0.9, 1.0), 0.87, abs_tol=1e-9)

def test_s_base_all_zero():
    assert s_base(0, 0, 0) == 0.0

def test_s_base_all_one():
    assert math.isclose(s_base(1, 1, 1), 1.0, abs_tol=1e-9)


# ─── E_exposure ───────────────────────────────────────────────────────────────

def test_e_exposure_minimum():
    # min 0.2 even when both inputs near zero
    assert e_exposure(0.0, 0.0) == 0.2

def test_e_exposure_internet_kev():
    # reachability=1.0, likelihood=1.0
    assert e_exposure(1.0, 1.0) == 1.0

def test_e_exposure_floor_applied():
    # 0.1 * 0.1 = 0.01 < 0.2 → clamp to 0.2
    assert e_exposure(0.1, 0.1) == 0.2

def test_e_exposure_above_floor():
    assert math.isclose(e_exposure(0.7, 0.7), 0.49, abs_tol=1e-9)


# ─── I_impact ─────────────────────────────────────────────────────────────────

def test_i_impact_criticality_1():
    # 0.4 + 0.6*(1-1)/4 = 0.4
    assert math.isclose(i_impact(1), 0.4, abs_tol=1e-9)

def test_i_impact_criticality_5():
    # 0.4 + 0.6*(5-1)/4 = 0.4 + 0.6 = 1.0
    assert math.isclose(i_impact(5), 1.0, abs_tol=1e-9)

def test_i_impact_criticality_3():
    # 0.4 + 0.6*2/4 = 0.4 + 0.3 = 0.7
    assert math.isclose(i_impact(3), 0.7, abs_tol=1e-9)


# ─── S_ctx ────────────────────────────────────────────────────────────────────

def test_s_ctx_product():
    sb = s_base(0.8, 0.9, 1.0)
    ee = e_exposure(1.0, 1.0)
    ii = i_impact(3)
    assert math.isclose(s_ctx(sb, ee, ii), sb * ee * ii, abs_tol=1e-9)

def test_s_ctx_in_unit_interval():
    for sev in [0.0, 0.5, 1.0]:
        for crit in [1, 3, 5]:
            sb = s_base(sev, 0.9, 1.0)
            ee = e_exposure(0.7, 0.5)
            ii = i_impact(crit)
            sc = s_ctx(sb, ee, ii)
            assert 0.0 <= sc <= 1.0


# ─── Recency decay ────────────────────────────────────────────────────────────

def test_recency_at_zero_days():
    # age=0 → factor=1.0
    assert math.isclose(recency_factor(0, "cve"), 1.0, abs_tol=1e-6)

def test_recency_at_half_life_cve():
    # half-life 180 days → ~0.5
    assert math.isclose(recency_factor(180, "cve"), 0.5, abs_tol=0.01)

def test_recency_at_half_life_ioc():
    assert math.isclose(recency_factor(14, "ioc"), 0.5, abs_tol=0.01)

def test_recency_at_half_life_phishing():
    assert math.isclose(recency_factor(7, "phishing"), 0.5, abs_tol=0.01)

def test_recency_at_half_life_leak():
    assert math.isclose(recency_factor(365, "leak"), 0.5, abs_tol=0.01)

def test_recency_always_positive():
    for domain in ["cve", "ioc", "phishing", "leak"]:
        for age in [0, 30, 365, 3650]:
            assert recency_factor(age, domain) > 0


# ─── Likelihood ───────────────────────────────────────────────────────────────

def test_likelihood_kev():
    assert likelihood(is_kev=True, epss=0.0, sector_bonus=0.0) == 1.0

def test_likelihood_no_kev_no_epss():
    # min(1, 0.4 + 0.6*0 + 0) = 0.4
    assert math.isclose(likelihood(False, 0.0, 0.0), 0.4, abs_tol=1e-9)

def test_likelihood_capped_at_1():
    assert likelihood(False, 1.0, 0.1) == 1.0

def test_likelihood_ransomware_bonus():
    base = likelihood(False, 0.5, 0.0)
    with_bonus = likelihood(False, 0.5, 0.1)
    assert with_bonus > base


# ─── Floors ───────────────────────────────────────────────────────────────────

def test_floor_kev_confirmed_raises_to_high():
    # S_ctx=0.1 (Low) → floor to 0.40 (High)
    result = apply_floor(0.1, is_kev=True, kev_ransomware=False, internet_facing=False, confirmed=True)
    assert result >= 0.40

def test_floor_kev_ransomware_internet_raises_to_critical():
    result = apply_floor(0.1, is_kev=True, kev_ransomware=True, internet_facing=True, confirmed=True)
    assert result >= 0.70

def test_floor_does_not_lower_score():
    high_score = 0.85
    result = apply_floor(high_score, is_kev=True, kev_ransomware=False, internet_facing=False, confirmed=True)
    assert result >= high_score

def test_floor_possible_match_no_effect():
    # confirmed=False → no floor
    result = apply_floor(0.1, is_kev=True, kev_ransomware=True, internet_facing=True, confirmed=False)
    assert result == 0.1


# ─── R_asset aggregation ──────────────────────────────────────────────────────

def test_r_asset_single_finding():
    assert math.isclose(r_asset([0.5]), 0.5, abs_tol=1e-9)

def test_r_asset_capped_at_one():
    assert r_asset([0.9, 0.9, 0.9]) <= 1.0

def test_r_asset_max_dominates():
    result = r_asset([0.6, 0.1, 0.1])
    assert result > 0.6  # max + small contribution from others

def test_r_asset_ten_medium_below_critical():
    # 10 findings at S'=0.3 → R_asset < 0.70 (not Critical)
    ten_medium = [0.3] * 10
    result = r_asset(ten_medium)
    assert result < 0.70

def test_r_asset_ten_medium_ceiling():
    # spec says "around 0.44 (theoretical ceiling 0.45)"
    ten_medium = [0.3] * 10
    result = r_asset(ten_medium)
    assert result <= 0.45 + 1e-9

def test_r_asset_cap_contribution():
    # extra findings beyond the first contribute at most 0.15
    result = r_asset([0.5] + [0.9] * 100)
    assert result <= 0.5 + 0.15 + 1e-9  # first is 0.5, max+cap

def test_r_asset_empty():
    assert r_asset([]) == 0.0


# ─── R_tenant ─────────────────────────────────────────────────────────────────

def test_r_tenant_all_domains():
    # sum of betas = 0.4+0.3+0.2+0.1 = 1.0
    r = r_tenant({"infrastructure": 0.5, "leak": 0.5, "phishing": 0.5, "reputation": 0.5})
    assert math.isclose(r, 0.5, abs_tol=1e-9)

def test_r_tenant_missing_domain_zero():
    # missing domain contributes 0, weight not redistributed
    r = r_tenant({"infrastructure": 1.0})
    assert math.isclose(r, BETAS["infrastructure"] * 1.0, abs_tol=1e-9)

def test_r_tenant_in_unit_interval():
    r = r_tenant({"infrastructure": 0.8, "leak": 0.6})
    assert 0.0 <= r <= 1.0


# ─── Thresholds ───────────────────────────────────────────────────────────────

def test_threshold_low():
    assert level_from_score(0.0) == "low"
    assert level_from_score(0.19) == "low"

def test_threshold_medium():
    assert level_from_score(0.2) == "medium"
    assert level_from_score(0.39) == "medium"

def test_threshold_high():
    assert level_from_score(0.4) == "high"
    assert level_from_score(0.699) == "high"

def test_threshold_critical():
    assert level_from_score(0.7) == "critical"
    assert level_from_score(1.0) == "critical"


# ─── Hysteresis ───────────────────────────────────────────────────────────────

def test_hysteresis_drop_blocked_at_boundary():
    # Critical threshold 0.70 → need to drop to < 0.65 to leave Critical
    assert level_with_hysteresis(0.66, prev_level="critical") == "critical"

def test_hysteresis_drop_allowed_below():
    assert level_with_hysteresis(0.64, prev_level="critical") == "high"

def test_hysteresis_rise_no_hysteresis():
    # Rising through 0.70 triggers immediately
    assert level_with_hysteresis(0.70, prev_level="high") == "critical"

def test_hysteresis_stable_no_change():
    assert level_with_hysteresis(0.5, prev_level="high") == "high"

def test_hysteresis_all_boundaries():
    # Drop through each threshold: needs 0.05 clearance
    assert level_with_hysteresis(0.36, prev_level="medium") == "medium"  # blocked
    assert level_with_hysteresis(0.14, prev_level="medium") == "low"      # allowed
    assert level_with_hysteresis(0.36, prev_level="high") == "high"       # blocked (not 0.05 below 0.4)
    assert level_with_hysteresis(0.34, prev_level="high") == "medium"     # allowed
