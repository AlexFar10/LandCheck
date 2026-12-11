"""Standard error object (PRD Section 12.7)."""

import logging
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exception_handlers import http_exception_handler
from fastapi.responses import JSONResponse, Response
from starlette.exceptions import HTTPException

log = logging.getLogger(__name__)

# Raised by the router, not by an endpoint: an unknown path or a method it does not accept.
ROUTING_ERRORS = {
    404: ("NOT_FOUND", "Unknown path."),
    405: ("METHOD_NOT_ALLOWED", "Method not allowed."),
}


class ApiError(Exception):
    def __init__(
        self,
        status: int,
        code: str,
        message: str,
        details: dict[str, Any] | None = None,
        headers: dict[str, str] | None = None,
    ) -> None:
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message
        self.details = details or {}
        # e.g. Retry-After on a 429
        self.headers = headers or {}


def error_body(code: str, message: str, details: dict[str, Any] | None = None) -> dict:
    return {"error": {"code": code, "message": message, "details": details or {}}}


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def _api_error(_: Request, exc: ApiError) -> JSONResponse:
        return JSONResponse(error_body(exc.code, exc.message, exc.details), exc.status, headers=exc.headers)

    @app.exception_handler(HTTPException)
    async def _routing_error(request: Request, exc: HTTPException) -> Response:
        if exc.status_code not in ROUTING_ERRORS:
            return await http_exception_handler(request, exc)
        code, message = ROUTING_ERRORS[exc.status_code]
        # The headers carry Allow on a 405.
        return JSONResponse(error_body(code, message), exc.status_code, headers=exc.headers)

    @app.exception_handler(Exception)
    async def _internal_error(request: Request, exc: Exception) -> JSONResponse:
        # Details stay in the server log, never in the response.
        log.exception("Unhandled error on %s %s", request.method, request.url.path)
        return JSONResponse(error_body("INTERNAL_ERROR", "Unexpected server error."), 500)
