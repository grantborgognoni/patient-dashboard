import logging
from datetime import UTC, datetime, tzinfo
from functools import lru_cache
from typing import Annotated

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.notes import repository as notes_repository
from app.patients.models import Patient, calculate_age
from app.summary.llm import LlmNarrativeWriter, NarrativeUnavailableError
from app.summary.narrative import (
    NarrativeContext,
    NarrativeWriter,
    NoteExcerpt,
    TemplateNarrativeWriter,
    build_overview,
)
from app.summary.schemas import NarrativeSource, PatientSummary

logger = logging.getLogger("app.summary")


@lru_cache
def get_llm_writer() -> NarrativeWriter | None:
    """The LLM writer when a key is configured, otherwise None. Tests override this."""
    api_key = get_settings().anthropic_api_key
    return LlmNarrativeWriter(api_key.get_secret_value()) if api_key else None


LlmWriterDep = Annotated[NarrativeWriter | None, Depends(get_llm_writer)]


async def build_summary(
    session: AsyncSession,
    patient: Patient,
    llm_writer: NarrativeWriter | None,
    time_zone: tzinfo = UTC,
) -> PatientSummary:
    notes = await notes_repository.list_notes(session, patient.id)
    context = NarrativeContext(
        age=calculate_age(patient.date_of_birth),
        conditions=patient.conditions,
        allergies=patient.allergies,
        notes=[
            # Dates in the narrative use the reader's time zone, so they match the
            # note list the reader sees next to it.
            NoteExcerpt(timestamp=note.timestamp.astimezone(time_zone), content=note.content)
            for note in reversed(notes)
        ],
    )

    overview = build_overview(patient, len(notes))
    # Everything from the database is loaded. Release the connection now, so a
    # slow model call does not hold one from the pool for its whole duration.
    await session.close()

    narrative: str | None = None
    source = NarrativeSource.TEMPLATE
    # With no notes there is nothing for a model to add, so skip the call.
    if llm_writer and notes:
        try:
            narrative = await llm_writer.write(context)
            source = NarrativeSource.LLM
        except NarrativeUnavailableError as exc:
            logger.warning("Falling back to the template narrative", extra={"reason": str(exc)})
    if narrative is None:
        narrative = await TemplateNarrativeWriter().write(context)

    return PatientSummary(
        patient_id=patient.id,
        name=patient.full_name,
        mrn=patient.mrn,
        age=context.age,
        blood_type=patient.blood_type,
        status=patient.status,
        conditions=patient.conditions,
        allergies=patient.allergies,
        last_visit=patient.last_visit,
        note_count=len(notes),
        summary=f"{overview} {narrative}",
        overview=overview,
        narrative=narrative,
        narrative_source=source,
        generated_at=datetime.now(UTC),
    )
