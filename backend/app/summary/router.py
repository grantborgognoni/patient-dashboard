from datetime import UTC, tzinfo
from typing import Annotated
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, Query

from app.core.db import SessionDep
from app.core.errors import NOT_FOUND_RESPONSE, VALIDATION_ERROR_RESPONSE
from app.patients.router import PatientDep
from app.summary.schemas import PatientSummary
from app.summary.service import LlmWriterDep, build_summary

router = APIRouter(
    prefix="/patients/{patient_id}/summary", tags=["summary"], responses=VALIDATION_ERROR_RESPONSE
)


def _time_zone(name: str | None) -> tzinfo:
    """The reader's time zone, or UTC when it is missing or not a known zone."""
    if not name:
        return UTC
    try:
        return ZoneInfo(name)
    except ZoneInfoNotFoundError, ValueError:
        return UTC


@router.get("", responses=NOT_FOUND_RESPONSE)
async def get_patient_summary(
    patient: PatientDep,
    session: SessionDep,
    llm_writer: LlmWriterDep,
    tz: Annotated[
        str | None,
        Query(
            max_length=64,
            description="IANA time zone for dates in the text, such as America/Chicago. "
            "Defaults to UTC.",
        ),
    ] = None,
) -> PatientSummary:
    """Summarize a patient: who they are, their conditions and allergies, and a
    narrative of their notes. `narrative_source` says whether a model or the
    template wrote the narrative."""
    return await build_summary(session, patient, llm_writer, _time_zone(tz))
