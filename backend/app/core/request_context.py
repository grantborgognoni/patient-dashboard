from contextvars import ContextVar

# Set by the request logging middleware. A context variable follows the request
# through async code, so log lines and error bodies can include the ID without
# passing it through every function.
_request_id: ContextVar[str | None] = ContextVar("request_id", default=None)


def get_request_id() -> str | None:
    return _request_id.get()


def set_request_id(value: str) -> None:
    _request_id.set(value)
