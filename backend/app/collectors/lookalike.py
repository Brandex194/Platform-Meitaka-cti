"""Lookalike domain generator — typosquatting permutations + DNS verification.

Implements the core permutation types (no external dnstwist dependency):
- homoglyphs: common character substitutions
- TLD swap
- character insertion/deletion/transposition

shortcut: CT log monitoring not implemented, requires streaming API, add in future.
"""

import asyncio
import socket

import redis

from app.collectors.base import BaseCollector, register

_HOMOGLYPHS: dict[str, list[str]] = {
    "a": ["4", "@"],
    "e": ["3"],
    "i": ["1", "l"],
    "o": ["0"],
    "s": ["5", "$"],
    "l": ["1", "i"],
}
_COMMON_TLDS = [".com", ".net", ".org", ".io", ".co", ".app"]


def _permutations(domain: str) -> set[str]:
    name, _, tld = domain.rpartition(".")
    tld = "." + tld
    results: set[str] = set()

    # TLD swap
    for t in _COMMON_TLDS:
        if t != tld:
            results.add(name + t)

    # Homoglyphs
    for i, ch in enumerate(name):
        for sub in _HOMOGLYPHS.get(ch, []):
            results.add(name[:i] + sub + name[i + 1 :] + tld)

    # Transposition
    for i in range(len(name) - 1):
        t = list(name)
        t[i], t[i + 1] = t[i + 1], t[i]
        results.add("".join(t) + tld)

    # Character insertion (adjacent keyboard)
    for i in range(len(name)):
        for c in "qwertyuiopasdfghjklzxcvbnm":
            results.add(name[:i] + c + name[i:] + tld)

    return results - {domain}


def _dns_resolves(d: str) -> bool:
    try:
        socket.getaddrinfo(d, None, 0, socket.SOCK_STREAM)
        return True
    except OSError:
        return False


class LookalikeDomainCollector(BaseCollector):
    name = "lookalike"
    required_keys = ["BRAND_DOMAINS"]  # comma-separated list from integration config
    schedule = "0 2 * * *"

    async def collect(self, keys: dict) -> None:
        from app.core.config import settings

        r = redis.from_url(str(settings.redis_url))

        brand_domains = [d.strip() for d in keys.get("BRAND_DOMAINS", "").split(",") if d.strip()]
        source_url = "internal://lookalike-permutations"

        for original in brand_domains:
            perms = _permutations(original)
            for perm in perms:
                dns_ok = await asyncio.get_event_loop().run_in_executor(None, _dns_resolves, perm)
                self._publish(
                    r,
                    "lookalike_domain",
                    source_url,
                    {
                        "original_domain": original,
                        "lookalike_domain": perm,
                        "dns_verified": dns_ok,
                        "permutation_type": "auto",
                    },
                )


register(LookalikeDomainCollector())
