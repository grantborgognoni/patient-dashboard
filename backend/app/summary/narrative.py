"""Turn a patient's notes into a short narrative.

There are two writers behind one interface. The template writer is deterministic
and has no dependencies, so it always works. The LLM writer produces better prose
and can fail, so the service falls back to the template when it does.
"""

import re
from dataclasses import dataclass
from datetime import date, datetime
from typing import Protocol

from app.patients.models import Patient
from app.patients.schemas import calculate_age

MAX_NOTES_IN_TEMPLATE = 5
MAX_EXCERPT_LENGTH = 220


@dataclass(frozen=True)
class NoteExcerpt:
    timestamp: datetime
    content: str


@dataclass(frozen=True)
class NarrativeContext:
    """Everything a writer may use. It has no name, birth date or contact details:
    the narrative does not need them, so they never leave this service."""

    age: int
    conditions: list[str]
    allergies: list[str]
    notes: list[NoteExcerpt]  # oldest first


class NarrativeWriter(Protocol):
    async def write(self, context: NarrativeContext) -> str: ...


def format_date(value: date) -> str:
    return f"{value:%b} {value.day}, {value.year}"


def _join(items: list[str]) -> str:
    if len(items) <= 1:
        return "".join(items)
    return f"{', '.join(items[:-1])} and {items[-1]}"


def _excerpt(content: str) -> str:
    """The first sentence of a note, capped so one long note can't take over."""
    text = " ".join(content.split())
    first_sentence = re.split(r"(?<=[.!?])\s", text, maxsplit=1)[0]
    if len(first_sentence) > MAX_EXCERPT_LENGTH:
        first_sentence = first_sentence[: MAX_EXCERPT_LENGTH - 1].rstrip() + "…"
    return first_sentence if first_sentence[-1] in ".!?…" else first_sentence + "."


def build_overview(patient: Patient, note_count: int) -> str:
    """The identifying and clinical facts, written by code so they are always exact."""
    blood_type = f"blood type {patient.blood_type}" if patient.blood_type else "blood type unknown"
    sentences = [
        f"{patient.full_name} ({patient.mrn}) is a {calculate_age(patient.date_of_birth)}-year-old "
        f"patient, {blood_type}, with {patient.status} status."
    ]
    sentences.append(
        f"Conditions on record: {_join(patient.conditions)}."
        if patient.conditions
        else "No conditions are on record."
    )
    sentences.append(
        f"Allergies: {_join(patient.allergies)}."
        if patient.allergies
        else "No allergies are on record."
    )
    if patient.last_visit:
        sentences.append(f"The last visit was on {format_date(patient.last_visit)}.")
    notes = "note" if note_count == 1 else "notes"
    sentences.append(f"The chart has {note_count} clinical {notes}.")
    return " ".join(sentences)


class TemplateNarrativeWriter:
    """Builds a dated timeline from the first sentence of the most recent notes."""

    async def write(self, context: NarrativeContext) -> str:
        notes = context.notes
        if not notes:
            return "No clinical notes are on record."

        first, last = notes[0], notes[-1]
        if len(notes) == 1:
            opening = f"The chart has one note, from {format_date(first.timestamp)}."
        else:
            opening = (
                f"The notes run from {format_date(first.timestamp)} "
                f"to {format_date(last.timestamp)}."
            )

        recent = notes[-MAX_NOTES_IN_TEMPLATE:]
        timeline = " ".join(
            f"On {format_date(note.timestamp)}: {_excerpt(note.content)}" for note in recent
        )
        skipped = len(notes) - len(recent)
        earlier = ""
        if skipped:
            earlier = f" {skipped} earlier {'note is' if skipped == 1 else 'notes are'} not shown."
        return f"{opening} {timeline}{earlier}"
