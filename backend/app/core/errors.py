from http import HTTPStatus

from fastapi import HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel


class ProblemDetail(BaseModel):
    type: str = "about:blank"
    title: str
    status: int
    detail: str | None = None
    instance: str | None = None


async def http_exception_handler(request: Request, exc: HTTPException) -> JSONResponse:
    try:
        title = HTTPStatus(exc.status_code).phrase
    except ValueError:
        title = "Error"
    return JSONResponse(
        status_code=exc.status_code,
        content=ProblemDetail(
            title=title,
            status=exc.status_code,
            detail=str(exc.detail) if exc.detail else None,
            instance=str(request.url),
        ).model_dump(exclude_none=True),
        media_type="application/problem+json",
    )


async def validation_exception_handler(
    request: Request, exc: RequestValidationError
) -> JSONResponse:
    return JSONResponse(
        status_code=422,
        content=ProblemDetail(
            type="https://tools.ietf.org/html/rfc9457",
            title="Unprocessable Entity",
            status=422,
            detail=str(exc.errors()),
            instance=str(request.url),
        ).model_dump(exclude_none=True),
        media_type="application/problem+json",
    )
