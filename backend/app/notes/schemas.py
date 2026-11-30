import uuid
from datetime import UTC, datetime, timedelta
from typing import Annotated

from pydantic import AwareDatetime, BaseModel, ConfigDict, StringConstraints, field_validator

MAX_NOTE_LENGTH = 10_000
# Allow for a client clock that runs slightly ahead of the server.
CLOCK_SKEW_TOLERANCE = timedelta(minutes=5)


class NoteCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    content: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=MAX_NOTE_LENGTH)
    ]
    # Optional: the server uses the current time when the client sends none.
    # A timestamp without a UTC offset is rejected, because it is ambiguous.
    timestamp: AwareDatetime | None = None

    @field_validator("timestamp")
    @classmethod
    def _timestamp_is_not_in_the_future(cls, value: datetime | None) -> datetime | None:
        if value and value > datetime.now(UTC) + CLOCK_SKEW_TOLERANCE:
            raise ValueError("The note time can't be in the future.")
        return value


class NoteRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    patient_id: uuid.UUID
    content: str
    timestamp: datetime
    created_at: datetime
