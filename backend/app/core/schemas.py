import uuid

from pydantic import BaseModel, field_validator


class RequestModel(BaseModel):
    """Base class for every request body and query model."""

    @field_validator("*", mode="before")
    @classmethod
    def _reject_null_characters(cls, value: object) -> object:
        # Postgres can't store a NUL character in text. Without this check the
        # insert or the search fails in the database and the client gets a 500.
        values = value if isinstance(value, list) else [value]
        if any(isinstance(item, str) and "\x00" in item for item in values):
            raise ValueError("Text can't contain a null character.")
        return value


def parse_id(value: str) -> uuid.UUID | None:
    """Parse an ID from a URL. A malformed ID names no record, so the caller
    answers 404, the same as for an ID that is well formed but unknown."""
    try:
        return uuid.UUID(value)
    except ValueError:
        return None
