from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1 import router as v1_router
from app.core.config import settings as _settings
from app.core.errors import http_exception_handler, validation_exception_handler
from app.core.ratelimit import check_rate_limit
from app.db.session import engine

_MAX_REQUEST_BYTES = 2 * 1024 * 1024  # 2 MB

_SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "X-XSS-Protection": "1; mode=block",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "geolocation=(), microphone=(), camera=()",
    "Content-Security-Policy": (
        "default-src 'self'; "
        "script-src 'self'; "
        "style-src 'self' 'unsafe-inline'; "
        "img-src 'self' data:; "
        "connect-src 'self';"
    ),
    "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
}


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    await engine.dispose()


app = FastAPI(
    title="Meitaka CTI",
    version="0.1.0",
    docs_url="/api/docs" if _settings.DEBUG else None,
    redoc_url="/api/redoc" if _settings.DEBUG else None,
    openapi_url="/api/openapi.json" if _settings.DEBUG else None,
    lifespan=lifespan,
    dependencies=[Depends(check_rate_limit)],
)

# CORS — restrictive: only the configured frontend origin
app.add_middleware(
    CORSMiddleware,
    allow_origins=_settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.middleware("http")
async def _security_headers(request: Request, call_next):
    """Inject security headers and enforce request size limit."""
    content_length = request.headers.get("content-length")
    if content_length and int(content_length) > _MAX_REQUEST_BYTES:
        return Response(status_code=413, content="Request too large")

    response = await call_next(request)
    for header, value in _SECURITY_HEADERS.items():
        response.headers[header] = value
    # Never expose internals in Server header
    response.headers["Server"] = "meitaka"
    return response


app.add_exception_handler(HTTPException, http_exception_handler)
app.add_exception_handler(RequestValidationError, validation_exception_handler)

app.include_router(v1_router, prefix="/api/v1")
