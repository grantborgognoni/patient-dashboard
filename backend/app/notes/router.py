import uuid

from fastapi import APIRouter, Response, status

from app.core.db import SessionDep
from app.core.errors import ERROR_RESPONSES, ErrorCode, NotFoundError
from app.notes import repository
from app.notes.models import Note
from app.notes.schemas import NoteCreate, NoteRead
from app.patients.router import PatientDep

router = APIRouter(prefix="/patients/{patient_id}/notes", tags=["notes"])


@router.get("", response_model=list[NoteRead], responses={404: ERROR_RESPONSES[404]})
async def list_notes(patient: PatientDep, session: SessionDep) -> list[Note]:
    """Return every note for the patient, newest first."""
    return await repository.list_notes(session, patient.id)


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=NoteRead,
    responses=ERROR_RESPONSES,
)
async def create_note(
    patient: PatientDep, data: NoteCreate, session: SessionDep, response: Response
) -> Note:
    note = await repository.create_note(session, patient.id, data)
    response.headers["Location"] = f"/patients/{patient.id}/notes/{note.id}"
    return note


@router.delete(
    "/{note_id}", status_code=status.HTTP_204_NO_CONTENT, responses={404: ERROR_RESPONSES[404]}
)
async def delete_note(patient: PatientDep, note_id: uuid.UUID, session: SessionDep) -> None:
    note = await repository.get_note(session, patient.id, note_id)
    if note is None:
        raise NotFoundError("Note not found.", ErrorCode.NOTE_NOT_FOUND)
    await repository.delete_note(session, note)
