import logging
import re
import time
import uuid

from starlette.datastructures import MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.core.errors import internal_error_response
from app.core.request_context import set_request_id

logger = logging.getLogger("app.request")

REQUEST_ID_HEADER = "X-Request-ID"
# A caller-supplied ID is written to the log, so restrict it to a safe alphabet.
_SAFE_REQUEST_ID = re.compile(r"^[A-Za-z0-9._-]{1,64}$")


class RequestLoggingMiddleware:
    """Log one structured line per request and attach a request ID.

    It also turns any unexpected exception into the API's 500 response.

    The line has the method, path, matched route, status and duration. It leaves
    out the query string and the bodies on purpose: a search for a patient puts
    their name in the query string, and that must not reach the logs.

    This is a plain ASGI middleware, not `BaseHTTPMiddleware`, which runs the app
    in a separate task and breaks context variables and streaming responses.
    """

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        request_id = self._incoming_request_id(scope) or uuid.uuid4().hex
        set_request_id(request_id)

        started = time.perf_counter()
        status_code = 500
        response_started = False

        async def send_with_request_id(message: Message) -> None:
            nonlocal status_code, response_started
            if message["type"] == "http.response.start":
                response_started = True
                status_code = message["status"]
                MutableHeaders(scope=message)[REQUEST_ID_HEADER] = request_id
            await send(message)

        try:
            await self.app(scope, receive, send_with_request_id)
        except Exception:
            # An unexpected error is handled here, not in a FastAPI exception
            # handler. Starlette runs those outside this middleware, so the 500
            # would miss the request ID header and be logged a second time.
            logger.exception("Unhandled exception")
            if response_started:
                raise
            await internal_error_response()(scope, receive, send_with_request_id)
        finally:
            route = scope.get("route")
            duration_ms = round((time.perf_counter() - started) * 1000, 1)
            if status_code >= 500:
                level = logging.ERROR
            elif scope["path"].startswith("/health"):
                # Health probes arrive every few seconds. Keep them out of the
                # default log level so real requests stay readable.
                level = logging.DEBUG
            else:
                level = logging.INFO
            logger.log(
                level,
                "request",
                extra={
                    "method": scope["method"],
                    "path": scope["path"],
                    "route": getattr(route, "path", None),
                    "status": status_code,
                    "duration_ms": duration_ms,
                },
            )

    @staticmethod
    def _incoming_request_id(scope: Scope) -> str | None:
        for name, value in scope["headers"]:
            if name == REQUEST_ID_HEADER.lower().encode():
                candidate = value.decode("latin-1")
                return candidate if _SAFE_REQUEST_ID.match(candidate) else None
        return None
