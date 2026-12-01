"""One error shape for the whole API.

Every non-2xx response has the same body, so a client handles errors in one place:

    {"error": "Patient not found.", "code": "PATIENT_NOT_FOUND",
     "request_id": "…", "details": [{"field": "email", "message": "…"}]}

Clients branch on `code`, which is stable. `error` is for people and can change.
"""

from enum import StrEnum
from http import HTTPStatus
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.core.request_context import get_request_id


class ErrorCode(StrEnum):
    VALIDATION_ERROR = "VALIDATION_ERROR"
    PATIENT_NOT_FOUND = "PATIENT_NOT_FOUND"
    NOTE_NOT_FOUND = "NOTE_NOT_FOUND"
    NOT_FOUND = "NOT_FOUND"
    METHOD_NOT_ALLOWED = "METHOD_NOT_ALLOWED"
    HTTP_ERROR = "HTTP_ERROR"
    UNAVAILABLE = "UNAVAILABLE"
    INTERNAL_ERROR = "INTERNAL_ERROR"


class FieldError(BaseModel):
    field: str
    message: str


class ErrorResponse(BaseModel):
    error: str
    code: ErrorCode
    request_id: str | None = None
    details: list[FieldError] = []


class AppError(Exception):
    """An expected failure that maps to a specific HTTP response."""

    status_code: int = HTTPStatus.BAD_REQUEST
    code: ErrorCode = ErrorCode.HTTP_ERROR

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class UnavailableError(AppError):
    """Something this service depends on can't be reached. The caller can retry."""

    status_code = HTTPStatus.SERVICE_UNAVAILABLE
    code = ErrorCode.UNAVAILABLE


class NotFoundError(AppError):
    status_code = HTTPStatus.NOT_FOUND

    def __init__(self, message: str, code: ErrorCode = ErrorCode.NOT_FOUND) -> None:
        super().__init__(message)
        self.code = code


def _respond(
    status_code: int, code: ErrorCode, message: str, details: list[FieldError] | None = None
) -> JSONResponse:
    body = ErrorResponse(
        error=message, code=code, request_id=get_request_id(), details=details or []
    )
    return JSONResponse(status_code=status_code, content=body.model_dump(mode="json"))


def _field_path(loc: tuple[int | str, ...]) -> str:
    """Turn Pydantic's ("body", "allergies", 0) into "allergies.0".

    The frontend form library addresses fields the same way, so a server error
    lands on the input that caused it.
    """
    parts = [str(part) for part in loc if part not in ("body", "query", "path")]
    return ".".join(parts) or "request"


# Pydantic's wording is written for developers ("String should have at least 1
# character"). These replace it for the error types a form user can cause.
_FRIENDLY_MESSAGES = {
    "missing": "This field is required.",
    "string_too_short": "This field is required.",
    "string_too_long": "Enter {max_length} characters or fewer.",
    "enum": "Choose one of: {expected}.",
    "date_from_datetime_parsing": "Enter a valid date.",
    "date_parsing": "Enter a valid date.",
    "datetime_from_date_parsing": "Enter a valid date and time.",
    "datetime_parsing": "Enter a valid date and time.",
    "extra_forbidden": "This field is not recognized.",
    "uuid_parsing": "This is not a valid ID.",
    "json_invalid": "The request body is not valid JSON.",
}


def _message(error: dict[str, Any]) -> str:
    if str(error["msg"]).startswith("value is not a valid email address"):
        return "Enter a valid email address."
    if error["type"] == "extra_forbidden" and error["loc"][0] == "query":
        return "This parameter is not recognized. See /docs for the ones this endpoint accepts."
    template = _FRIENDLY_MESSAGES.get(error["type"])
    if template is None:
        return str(error["msg"]).removeprefix("Value error, ")
    return template.format(**error.get("ctx", {}))


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def handle_app_error(_: Request, exc: AppError) -> JSONResponse:
        return _respond(exc.status_code, exc.code, exc.message)

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        details = [
            FieldError(
                field=_field_path(tuple(error["loc"])),
                message=_message(error),
            )
            for error in exc.errors()
        ]
        return _respond(
            HTTPStatus.UNPROCESSABLE_ENTITY,
            ErrorCode.VALIDATION_ERROR,
            "The request has invalid fields.",
            details,
        )

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_error(_: Request, exc: StarletteHTTPException) -> JSONResponse:
        code = {
            HTTPStatus.NOT_FOUND: ErrorCode.NOT_FOUND,
            HTTPStatus.METHOD_NOT_ALLOWED: ErrorCode.METHOD_NOT_ALLOWED,
        }.get(HTTPStatus(exc.status_code), ErrorCode.HTTP_ERROR)
        return _respond(exc.status_code, code, str(exc.detail))


def internal_error_response() -> JSONResponse:
    """The body of every 500. It never includes the exception's message, which
    can contain patient data or SQL."""
    return _respond(
        HTTPStatus.INTERNAL_SERVER_ERROR,
        ErrorCode.INTERNAL_ERROR,
        "Something went wrong on our side. Try again.",
    )


# These put the real error body in the OpenAPI spec, in place of FastAPI's default
# validation error shape, so generated clients get the right type. Each resource
# router declares the 422. A route that can answer 404 adds that one.
VALIDATION_ERROR_RESPONSE: dict[int | str, dict[str, object]] = {
    422: {"model": ErrorResponse, "description": "The request has invalid fields."},
}
NOT_FOUND_RESPONSE: dict[int | str, dict[str, object]] = {
    404: {"model": ErrorResponse, "description": "The resource does not exist."},
}
