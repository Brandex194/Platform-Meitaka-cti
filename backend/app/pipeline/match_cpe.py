"""CPE version matching — pure functions, no I/O.

Implements the NVD cpeMatch logic:
  versionStartIncluding  <=  version  <   versionEndExcluding
  versionStartExcluding  <   version  <=  versionEndIncluding
  (absent bound = open)

Result: "confirmed" | "possible" | "no_match"
  - "possible" when the asset version is unknown (None / empty)
  - "confirmed" when the version falls within the bounds
  - "no_match" otherwise
"""
from __future__ import annotations

from dataclasses import dataclass
from functools import total_ordering
from typing import NamedTuple


@total_ordering
class _Version:
    """Lenient version comparison: splits on '.' and '-', pads to equal length."""

    def __init__(self, raw: str) -> None:
        self._raw = raw
        self._parts = self._parse(raw)

    @staticmethod
    def _parse(raw: str) -> tuple[int | str, ...]:
        import re
        parts = re.split(r"[.\-]", raw)
        result = []
        for p in parts:
            try:
                result.append(int(p))
            except ValueError:
                result.append(p.lower())
        return tuple(result)

    def _pad(self, other: "_Version") -> tuple:
        a, b = self._parts, other._parts
        length = max(len(a), len(b))
        # pad with 0 to equal length
        a = a + (0,) * (length - len(a))
        b = b + (0,) * (length - len(b))
        return a, b

    def __eq__(self, other: object) -> bool:
        if not isinstance(other, _Version):
            return NotImplemented
        a, b = self._pad(other)
        return a == b

    def __lt__(self, other: "_Version") -> bool:
        a, b = self._pad(other)
        for x, y in zip(a, b):
            if type(x) is type(y):
                if x != y:
                    return x < y  # type: ignore[operator]
            else:
                # mixed int/str: treat str as greater
                return isinstance(x, int)
        return len(a) < len(b)


@dataclass(frozen=True)
class CpeMatchConfig:
    cpe23: str
    version_start_including: str | None = None
    version_start_excluding: str | None = None
    version_end_including: str | None = None
    version_end_excluding: str | None = None


def match_version(asset_version: str | None, cfg: CpeMatchConfig) -> str:
    """Return 'confirmed', 'possible', or 'no_match'."""
    if not asset_version:
        # unknown version → possible match (low confidence)
        return "possible"

    v = _Version(asset_version)

    if cfg.version_start_including and v < _Version(cfg.version_start_including):
        return "no_match"
    if cfg.version_start_excluding and v <= _Version(cfg.version_start_excluding):
        return "no_match"
    if cfg.version_end_excluding and v >= _Version(cfg.version_end_excluding):
        return "no_match"
    if cfg.version_end_including and v > _Version(cfg.version_end_including):
        return "no_match"

    return "confirmed"


def cpe_product_matches(asset_cpe: str, vuln_cpe: str) -> bool:
    """True if the asset CPE product/vendor prefix matches the vulnerability CPE.

    Comparison is on cpe:2.3:a:<vendor>:<product> (first 4 components).
    """
    def _parts(c: str) -> list[str]:
        return c.lower().split(":")[:5]  # cpe:2.3:type:vendor:product

    ap, vp = _parts(asset_cpe), _parts(vuln_cpe)
    return ap == vp
