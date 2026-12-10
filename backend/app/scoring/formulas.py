"""Scoring formulas — pure functions, no I/O.

All values are in [0, 1]. The coefficients live in ScoreRule (DB), not here.
These functions accept floats directly; callers resolve DB values first.

Formulas (verbatim from spec):
  S_base  = 0.5*severity + 0.3*confidence + 0.2*recency
  S_ctx   = S_base * E_exposure * I_impact
  E_exposure = max(0.2, reachability * likelihood)
  I_impact   = 0.4 + 0.6 * (criticality - 1) / 4
  S'_i       = alpha_i * S_ctx_i
  R_asset    = min(1, max(S'_i) + min(0.15, 0.05 * sum(S'_j for j != argmax)))
  R_tenant   = sum(beta_d * R_d)
"""

from __future__ import annotations

import math

# Thresholds (spec: Low<0.2, Medium<0.4, High<0.7, Critical>=0.7)
_THRESHOLDS = [("low", 0.0), ("medium", 0.2), ("high", 0.4), ("critical", 0.7)]

# Fixed beta weights (spec: not redistributed when domain missing)
BETAS: dict[str, float] = {
    "infrastructure": 0.40,
    "leak": 0.30,
    "phishing": 0.20,
    "reputation": 0.10,
}

# Recency half-lives in days
_HALF_LIVES: dict[str, float] = {
    "ioc": 14.0,
    "phishing": 7.0,
    "cve": 180.0,
    "leak": 365.0,
}

# Hysteresis: 0.05 below each threshold to drop
_HYSTERESIS = 0.05


def s_base(severity: float, confidence: float, recency: float) -> float:
    return 0.5 * severity + 0.3 * confidence + 0.2 * recency


def e_exposure(reachability: float, lhood: float) -> float:
    return max(0.2, reachability * lhood)


def i_impact(criticality: int) -> float:
    return 0.4 + 0.6 * (criticality - 1) / 4


def s_ctx(sb: float, ee: float, ii: float) -> float:
    return sb * ee * ii


def recency_factor(age_days: float, domain: str) -> float:
    """Exponential decay: f(t) = 2^(-t / half_life)."""
    half_life = _HALF_LIVES.get(domain, 180.0)
    return math.pow(2.0, -age_days / half_life)


def likelihood(is_kev: bool, epss: float, sector_bonus: float) -> float:
    if is_kev:
        return 1.0
    return min(1.0, 0.4 + 0.6 * epss + sector_bonus)


def apply_floor(
    score: float,
    *,
    is_kev: bool,
    kev_ransomware: bool,
    internet_facing: bool,
    confirmed: bool,
) -> float:
    """Apply KEV floors. Never lowers a score."""
    if not (is_kev and confirmed):
        return score
    if kev_ransomware and internet_facing:
        return max(score, 0.70)
    return max(score, 0.40)


def r_asset(scored_findings: list[float]) -> float:
    """Aggregate per-asset risk: worst dominates, others add ≤ 0.15."""
    if not scored_findings:
        return 0.0
    best = max(scored_findings)
    idx = scored_findings.index(best)
    others_sum = sum(s for i, s in enumerate(scored_findings) if i != idx)
    return min(1.0, best + min(0.15, 0.05 * others_sum))


def r_tenant(domain_scores: dict[str, float]) -> float:
    """Weighted sum of domain scores. Missing domains contribute 0, beta not redistributed."""
    return sum(BETAS.get(domain, 0.0) * score for domain, score in domain_scores.items())


def level_from_score(score: float) -> str:
    level = "low"
    for name, threshold in _THRESHOLDS:
        if score >= threshold:
            level = name
    return level


def level_with_hysteresis(score: float, prev_level: str) -> str:
    """Apply hysteresis: drop only if score is 0.05 below the lower bound of prev_level."""
    natural = level_from_score(score)
    _lower_bound = {"low": 0.0, "medium": 0.2, "high": 0.4, "critical": 0.7}
    _order = ["low", "medium", "high", "critical"]

    nat_idx = _order.index(natural)
    prev_idx = _order.index(prev_level)

    if nat_idx < prev_idx:
        prev_bound = _lower_bound[prev_level]
        if score >= prev_bound - _HYSTERESIS:
            return prev_level  # hysteresis blocks the drop
    return natural


def tenant_effective_level(asset_levels: list[str]) -> str:
    """Spec: if at least one asset is Critical, tenant level >= High."""
    _order = ["low", "medium", "high", "critical"]
    if not asset_levels:
        return "low"
    best = max(_order.index(lv) for lv in asset_levels)
    if _order[best] == "critical":
        return "high"  # tenant level minimum is High when any asset is Critical
    return _order[best]
