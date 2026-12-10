"""IOC normalisation — pure functions, no I/O.

Rules (from spec):
- refang: hxxp → http, [.] → ., [:] → :
- hash: lowercase
- punycode: IDN domain → ASCII
- URL: lowercase scheme+host, strip trailing slash, strip default port
- domain: strip trailing dot, lowercase
"""

import re
import urllib.parse

_REFANG = [
    (re.compile(r"hxxps?", re.I), lambda m: m.group(0).lower().replace("hxxp", "http")),
    (re.compile(r"\[?\.\]?"), lambda m: "."),
    (re.compile(r"\[:\]"), lambda m: ":"),
    (re.compile(r"\[\+\]"), lambda m: "+"),
]

_HASH_RE = re.compile(r"^[0-9a-fA-F]{32,64}$")


def refang(value: str) -> str:
    for pattern, repl in _REFANG:
        value = pattern.sub(repl, value)
    return value


def normalize_hash(value: str) -> str:
    return value.lower() if _HASH_RE.match(value) else value


def normalize_domain(domain: str) -> str:
    domain = domain.lower().rstrip(".")
    try:
        domain = domain.encode("idna").decode("ascii")
    except (UnicodeError, UnicodeDecodeError):
        pass
    return domain


def normalize_url(url: str) -> str:
    url = refang(url)
    try:
        p = urllib.parse.urlparse(url)
        scheme = p.scheme.lower()
        host = normalize_domain(p.hostname or "")
        # strip default ports
        port = p.port
        if (scheme == "http" and port == 80) or (scheme == "https" and port == 443):
            port = None
        netloc = host if port is None else f"{host}:{port}"
        path = p.path.rstrip("/") or "/"
        return urllib.parse.urlunparse((scheme, netloc, path, p.params, p.query, ""))
    except Exception:
        return url


def normalize_ioc(ioc_type: str, raw_value: str) -> str:
    """Return the canonical form for a given IOC type."""
    value = raw_value.strip()
    value = refang(value)
    if ioc_type in ("md5", "sha1", "sha256"):
        return normalize_hash(value)
    if ioc_type == "url":
        return normalize_url(value)
    if ioc_type in ("domain", "fqdn"):
        return normalize_domain(value)
    if ioc_type == "ip":
        return value.strip()
    if ioc_type == "email":
        return value.lower()
    return value


def detect_ioc_type(value: str) -> str | None:
    """Best-effort IOC type detection from a raw value."""
    value = value.strip()
    if re.match(r"^[0-9a-fA-F]{64}$", value):
        return "sha256"
    if re.match(r"^[0-9a-fA-F]{40}$", value):
        return "sha1"
    if re.match(r"^[0-9a-fA-F]{32}$", value):
        return "md5"
    if re.match(r"^https?://", value, re.I) or value.startswith("hxxp"):
        return "url"
    if re.match(r"^\d{1,3}(\.\d{1,3}){3}$", value):
        return "ip"
    if re.match(r"^[\w.-]+@[\w.-]+\.\w+$", value):
        return "email"
    if re.match(r"^[\w.-]+\.\w{2,}$", value):
        return "domain"
    return None
