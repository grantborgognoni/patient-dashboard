"""Turn a patient's notes into a short narrative.

There are two writers behind one interface. The template writer is deterministic
and has no dependencies, so it always works. The LLM writer produces better prose
and can fail, so the service falls back to the template when it does.
"""

import re
from dataclasses import dataclass
from datetime import date, datetime
from typing import Protocol

from app.patients.models import Patient, calculate_age

MAX_NOTES_IN_TEMPLATE = 5
MAX_EXCERPT_LENGTH = 220
MAX_LATEST_LENGTH = 480


@dataclass(frozen=True)
class NoteExcerpt:
    timestamp: datetime
    content: str


@dataclass(frozen=True)
class NarrativeContext:
    """Everything a writer may use.

    It carries no name, birth date, record number or contact details, because
    the narrative does not need them. Note text is passed as written. If an
    author typed a patient's name into a note, that text is still in here, so
    real data needs de-identified notes or a vendor agreement before the model
    writer is turned on.
    """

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


# A period after one of these does not end a sentence.
_ABBREVIATION = r"(?<!\bMr\.)(?<!\bMs\.)(?<!\bDr\.)(?<!\bMrs\.)(?<!\bvs\.)(?<!\bSt\.)"
_SENTENCE_BREAK = re.compile(rf"{_ABBREVIATION}(?<=[.!?])\s")


def _clip(text: str, limit: int) -> str:
    text = " ".join(text.split())
    if len(text) > limit:
        text = text[: limit - 1].rstrip() + "…"
    return text if text[-1] in ".!?…" else text + "."


def _excerpt(content: str) -> str:
    """The first sentence of a note, capped so one long note can't take over."""
    first_sentence = _SENTENCE_BREAK.split(" ".join(content.split()), maxsplit=1)[0]
    return _clip(first_sentence, MAX_EXCERPT_LENGTH)


def _latest(content: str) -> str:
    """The most recent note, in full up to a cap.

    Where things stand now is the point of a summary, and the decisive fact is
    often the note's last sentence: "sent to the emergency department".
    """
    return _clip(content, MAX_LATEST_LENGTH)


def _article(number: int) -> str:
    """ "an" before a number that starts with a vowel sound: 8, 11, 18 and the 80s."""
    return "an" if number in (8, 11, 18) or 80 <= number <= 89 else "a"


def build_overview(patient: Patient, note_count: int) -> str:
    """The identifying and clinical facts, written by code so they are always exact."""
    blood_type = f"blood type {patient.blood_type}" if patient.blood_type else "blood type unknown"
    age = calculate_age(patient.date_of_birth)
    sentences = [
        f"{patient.full_name} ({patient.mrn}) is {_article(age)} {age}-year-old patient, "
        f"{blood_type}, with {patient.status} status."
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
    """Tells the notes as a short dated story: the first note, the most recent
    notes, and the latest one last. Earlier notes contribute their first
    sentence. The latest note is told in full."""

    async def write(self, context: NarrativeContext) -> str:
        notes = context.notes
        if not notes:
            return "No clinical notes are on record."
        if len(notes) == 1:
            only = notes[0]
            return (
                f"The chart has one note. On {format_date(only.timestamp)}: {_latest(only.content)}"
            )

        # Always keep the first note, because it says why care began, then fill
        # the rest of the space with the most recent ones.
        shown = notes
        if len(notes) > MAX_NOTES_IN_TEMPLATE:
            shown = [notes[0], *notes[-(MAX_NOTES_IN_TEMPLATE - 1) :]]
        skipped = len(notes) - len(shown)
        first, *middle, latest = shown

        sentences = [
            f"The notes cover {format_date(notes[0].timestamp)} "
            f"to {format_date(notes[-1].timestamp)}.",
            f"The first, on {format_date(first.timestamp)}: {_excerpt(first.content)}",
        ]
        if skipped:
            sentences.append(
                f"{skipped} {'note that follows is' if skipped == 1 else 'notes that follow are'} "
                "left out here."
            )
        sentences += [
            f"On {format_date(note.timestamp)}: {_excerpt(note.content)}" for note in middle
        ]
        sentences.append(
            f"Most recently, on {format_date(latest.timestamp)}: {_latest(latest.content)}"
        )
        return " ".join(sentences)
