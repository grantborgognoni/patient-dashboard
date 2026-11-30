import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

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
    await session.commit()
    await session.refresh(note)
    return note


async def get_note(session: AsyncSession, patient_id: uuid.UUID, note_id: uuid.UUID) -> Note | None:
    # Filter by patient too, so a note can't be reached through another patient's URL.
    return await session.scalar(
        select(Note).where(Note.id == note_id, Note.patient_id == patient_id)
    )


async def delete_note(session: AsyncSession, note: Note) -> None:
    await session.delete(note)
    await session.commit()
