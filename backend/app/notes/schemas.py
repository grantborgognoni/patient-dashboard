import uuid
from datetime import UTC, datetime, timedelta
from typing import Annotated

from pydantic import (
    AliasChoices,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
)

from app.core.schemas import RequestModel

MAX_NOTE_LENGTH = 10_000
# Allow for a client clock that runs slightly ahead of the server.
CLOCK_SKEW_TOLERANCE = timedelta(minutes=5)


class NoteCreate(RequestModel):
    model_config = ConfigDict(extra="forbid")

    # The brief describes the body as "timestamp and text content", so `text`
    # is accepted as another name for `content`.
    content: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=MAX_NOTE_LENGTH)
    ] = Field(validation_alias=AliasChoices("content", "text"))
    # Optional: the server uses the current time when the client sends none.
    timestamp: datetime | None = None

    @field_validator("timestamp")
    @classmethod
    def _timestamp_is_utc_and_not_in_the_future(cls, value: datetime | None) -> datetime | None:
        if value is None:
            return None
        if value.tzinfo is None:
            # A timestamp with no offset is read as UTC, the convention for an API.
            value = value.replace(tzinfo=UTC)
        if value > datetime.now(UTC) + CLOCK_SKEW_TOLERANCE:
            raise ValueError("The note time can't be in the future.")
        return value


class NoteRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    patient_id: uuid.UUID
    content: str
    timestamp: datetime
    created_at: datetime
