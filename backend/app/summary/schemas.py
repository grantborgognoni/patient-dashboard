import uuid
from datetime import date, datetime
from enum import StrEnum

from pydantic import BaseModel

from app.patients.models import BloodType, PatientStatus


class NarrativeSource(StrEnum):
    TEMPLATE = "template"
    LLM = "llm"


class PatientSummary(BaseModel):
    """A summary a person can read, plus the facts it was built from.

    Code fills in every field except `narrative` straight from the database. Only
    `narrative` can come from a language model, and `narrative_source` says so.
    """

    patient_id: uuid.UUID
    name: str
    mrn: str
    age: int
    blood_type: BloodType | None
    status: PatientStatus
    conditions: list[str]
    allergies: list[str]
    last_visit: date | None
    note_count: int

    overview: str
    narrative: str
    narrative_source: NarrativeSource
    generated_at: datetime
