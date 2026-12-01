import re
import uuid
from datetime import date, datetime, timedelta
from enum import StrEnum
from typing import Annotated

from pydantic import (
    AfterValidator,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    EmailStr,
    Field,
    StringConstraints,
    ValidationInfo,
    computed_field,
    field_validator,
)

from app.core.pagination import DEFAULT_PAGE_SIZE, MAX_PAGE, MAX_PAGE_SIZE
from app.core.schemas import RequestModel
from app.patients.models import BloodType, PatientStatus, calculate_age

EARLIEST_BIRTH_DATE = date(1900, 1, 1)
MAX_TAGS = 50
MAX_TAG_LENGTH = 100


def _latest_allowed_date() -> date:
    """The latest date that is not "in the future" for any user.

    The server's clock is UTC. A person east of UTC is already on tomorrow's
    date, so today's date in their time zone must still pass.
    """
    return date.today() + timedelta(days=1)


def _blank_to_none(value: object) -> object:
    """An HTML form sends "" for an empty input. Store that as NULL."""
    if isinstance(value, str) and not value.strip():
        return None
    return value


def _valid_phone(value: str) -> str:
    digits = re.sub(r"\D", "", value)
    if not re.fullmatch(r"\+?[\d\s().-]+", value) or not 7 <= len(digits) <= 15:
        raise ValueError("Enter a valid phone number, such as (555) 010-1234.")
    return value


def _clean_tags(values: list[str]) -> list[str]:
    """Trim each entry, drop blanks and remove case-insensitive duplicates."""
    cleaned: list[str] = []
    seen: set[str] = set()
    for raw in values:
        value = raw.strip()
        if not value or value.lower() in seen:
            continue
        if len(value) > MAX_TAG_LENGTH:
            raise ValueError(f"Each entry must be {MAX_TAG_LENGTH} characters or fewer.")
        seen.add(value.lower())
        cleaned.append(value)
    if len(cleaned) > MAX_TAGS:
        raise ValueError(f"Enter {MAX_TAGS} entries or fewer.")
    return cleaned


Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Tags = Annotated[list[str], AfterValidator(_clean_tags)]

# Optional fields. The length limit sits on the inner `str`, so it is not applied
# to None. `_blank_to_none` runs first and turns "" into None.
_BlankToNone = BeforeValidator(_blank_to_none)
Line = Annotated[
    Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)] | None, _BlankToNone
]
ShortLine = Annotated[
    Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)] | None, _BlankToNone
]
PostalCode = Annotated[
    Annotated[str, StringConstraints(strip_whitespace=True, max_length=20)] | None, _BlankToNone
]
OptionalPhone = Annotated[
    Annotated[
        str,
        StringConstraints(strip_whitespace=True, max_length=32),
        AfterValidator(_valid_phone),
    ]
    | None,
    _BlankToNone,
]
OptionalEmail = Annotated[EmailStr | None, _BlankToNone]
OptionalBloodType = Annotated[BloodType | None, _BlankToNone]
OptionalDate = Annotated[date | None, _BlankToNone]


class PatientUpdate(RequestModel):
    """The body of `PUT /patients/{id}`.

    PUT replaces the whole record, so every field is required and has no default.
    A client that omits `allergies` gets a 422. It does not silently erase them.

    Unknown fields are ignored here, so a client can send back the record it got
    from GET, read-only fields included. Because every field is required, a
    misspelled name still fails as a missing field.
    """

    model_config = ConfigDict(extra="ignore")

    first_name: Name
    last_name: Name
    date_of_birth: date

    email: OptionalEmail
    phone: OptionalPhone
    address_line1: Line
    address_line2: Line
    city: ShortLine
    state: ShortLine
    postal_code: PostalCode

    blood_type: OptionalBloodType
    status: PatientStatus
    allergies: Tags
    conditions: Tags
    last_visit: OptionalDate

    @field_validator("date_of_birth")
    @classmethod
    def _date_of_birth_is_plausible(cls, value: date) -> date:
        if value > _latest_allowed_date():
            raise ValueError("Date of birth can't be in the future.")
        if value < EARLIEST_BIRTH_DATE:
            raise ValueError(f"Date of birth must be {EARLIEST_BIRTH_DATE.year} or later.")
        return value

    @field_validator("last_visit")
    @classmethod
    def _last_visit_is_plausible(cls, value: date | None, info: ValidationInfo) -> date | None:
        if value is None:
            return None
        if value > _latest_allowed_date():
            raise ValueError("Last visit can't be in the future.")
        # A field validator, not a model one, so the error names `last_visit` and a
        # form can show it there. `date_of_birth` is absent when it failed its own check.
        date_of_birth = info.data.get("date_of_birth")
        if date_of_birth and value < date_of_birth:
            raise ValueError("Last visit can't be before the date of birth.")
        return value


class PatientCreate(PatientUpdate):
    """The body of `POST /patients`. Only the name and date of birth are required.

    Unknown fields are rejected. Most fields are optional here, so a misspelled
    `allergys` would otherwise create a patient with no allergies on record.
    """

    model_config = ConfigDict(extra="forbid")

    email: OptionalEmail = None
    phone: OptionalPhone = None
    address_line1: Line = None
    address_line2: Line = None
    city: ShortLine = None
    state: ShortLine = None
    postal_code: PostalCode = None

    blood_type: OptionalBloodType = None
    status: PatientStatus = PatientStatus.ACTIVE
    allergies: Tags = Field(default_factory=list)
    conditions: Tags = Field(default_factory=list)
    last_visit: OptionalDate = None


class PatientListItem(BaseModel):
    """A row in the patient list. The detail endpoint returns the full record."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    mrn: str
    first_name: str
    last_name: str
    date_of_birth: date
    status: PatientStatus
    last_visit: date | None

    @computed_field  # type: ignore[prop-decorator]
    @property
    def name(self) -> str:
        return f"{self.first_name} {self.last_name}"

    @computed_field  # type: ignore[prop-decorator]
    @property
    def age(self) -> int:
        # Derived on read. A stored age would be wrong after the next birthday.
        return calculate_age(self.date_of_birth)


class PatientRead(PatientListItem):
    email: str | None
    phone: str | None
    address_line1: str | None
    address_line2: str | None
    city: str | None
    state: str | None
    postal_code: str | None

    blood_type: BloodType | None
    allergies: list[str]
    conditions: list[str]

    created_at: datetime
    updated_at: datetime


class PatientSort(StrEnum):
    NAME = "name"
    AGE = "age"
    LAST_VISIT = "last_visit"
    STATUS = "status"
    CREATED_AT = "created_at"


class SortOrder(StrEnum):
    ASC = "asc"
    DESC = "desc"


class PatientListParams(RequestModel):
    """Query parameters for `GET /patients`.

    An unknown parameter is a 422. Ignoring a misspelled filter would return
    every patient and look like a successful, filtered answer.
    """

    model_config = ConfigDict(extra="forbid")

    page: int = Field(1, ge=1, le=MAX_PAGE)
    page_size: int = Field(DEFAULT_PAGE_SIZE, ge=1, le=MAX_PAGE_SIZE)
    q: str | None = Field(
        None, max_length=100, description="Matches the name, record number or email."
    )
    status: list[PatientStatus] = Field(
        default_factory=list, description="Repeat the parameter to match several statuses."
    )
    sort: PatientSort = PatientSort.NAME
    order: SortOrder = SortOrder.ASC


class PatientStats(BaseModel):
    total: int
    by_status: dict[PatientStatus, int]
    seen_last_30_days: int
