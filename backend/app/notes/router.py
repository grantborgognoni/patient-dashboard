from fastapi import APIRouter, status

from app.core.db import SessionDep
from app.core.errors import (
    NOT_FOUND_RESPONSE,
    VALIDATION_ERROR_RESPONSE,
    ErrorCode,
    NotFoundError,
)
from app.core.schemas import parse_id
from app.notes import repository
from app.notes.models import Note
from app.notes.schemas import NoteCreate, NoteRead
from app.patients.router import PatientDep

router = APIRouter(
    prefix="/patients/{patient_id}/notes", tags=["notes"], responses=VALIDATION_ERROR_RESPONSE
)


@router.get("", response_model=list[NoteRead], responses=NOT_FOUND_RESPONSE)
async def list_notes(patient: PatientDep, session: SessionDep) -> list[Note]:
    """Return every note for the patient, newest first."""
    return await repository.list_notes(session, patient.id)


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=NoteRead,
    responses=NOT_FOUND_RESPONSE,
)
async def create_note(patient: PatientDep, data: NoteCreate, session: SessionDep) -> Note:
    """Add a note. Without a `timestamp`, the server's current time is used."""
    return await repository.create_note(session, patient.id, data)


@router.delete("/{note_id}", status_code=status.HTTP_204_NO_CONTENT, responses=NOT_FOUND_RESPONSE)
async def delete_note(patient: PatientDep, note_id: str, session: SessionDep) -> None:
    """Delete one note. A note reached through another patient's URL is a 404."""
    parsed_id = parse_id(note_id)
    note = await repository.get_note(session, patient.id, parsed_id) if parsed_id else None
    if note is None:
        raise NotFoundError("Note not found.", ErrorCode.NOTE_NOT_FOUND)
    await repository.delete_note(session, note)
