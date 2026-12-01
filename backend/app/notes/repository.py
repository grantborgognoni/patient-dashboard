import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ErrorCode, NotFoundError
from app.notes.models import Note
from app.notes.schemas import NoteCreate


async def list_notes(session: AsyncSession, patient_id: uuid.UUID) -> list[Note]:
    rows = await session.scalars(
        select(Note)
        .where(Note.patient_id == patient_id)
        .order_by(Note.timestamp.desc(), Note.id.asc())
    )
    return list(rows)


async def create_note(session: AsyncSession, patient_id: uuid.UUID, data: NoteCreate) -> Note:
    note = Note(
        patient_id=patient_id,
        content=data.content,
        timestamp=data.timestamp or datetime.now(UTC),
    )
    session.add(note)
    try:
        # Flush, reload, then commit. The INSERT locks the patient row through the
        # foreign key, so a concurrent delete waits for the commit and can't
        # cascade to this note before the reload.
        await session.flush()
    except IntegrityError as exc:
        # The only constraint a validated note can break is the foreign key:
        # another request deleted the patient after this one loaded it.
        raise NotFoundError("Patient not found.", ErrorCode.PATIENT_NOT_FOUND) from exc
    await session.refresh(note)
    await session.commit()
    return note


async def get_note(session: AsyncSession, patient_id: uuid.UUID, note_id: uuid.UUID) -> Note | None:
    # Filter by patient too, so a note can't be reached through another patient's URL.
    return await session.scalar(
        select(Note).where(Note.id == note_id, Note.patient_id == patient_id)
    )


async def delete_note(session: AsyncSession, note: Note) -> None:
    await session.delete(note)
    await session.commit()
