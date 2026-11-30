"""Checks for one summary narrative. Each returns True for a pass.

They are plain code, not a model judge: deterministic, free to run, and each one
states a property a clinician would care about. `tests/test_eval_graders.py`
proves that a good narrative passes and that each kind of bad one fails.
"""

import re
from collections.abc import Callable
from dataclasses import dataclass
from datetime import date
from typing import Any

_NUMBER = re.compile(r"\d+(?:\.\d+)?")
_SENTENCE_END = re.compile(r"[.!?](?:\s|$)")
_LIST_OR_HEADING = re.compile(r"^\s*(?:#|[-*•]\s|\d+[.)]\s)", re.MULTILINE)


@dataclass(frozen=True)
class Case:
    id: str
    tags: list[str]
    age: int
    conditions: list[str]
    allergies: list[str]
    notes: list[dict[str, str]]
    must_mention_any: list[str]
    must_not_mention: list[str]
    min_sentences: int = 3

    @classmethod
    def from_json(cls, raw: dict[str, Any]) -> Case:
        return cls(**raw)


def _numbers(text: str) -> set[str]:
    # "8.40" and "8.4" are the same value, and so are "07" and "7".
    return {str(float(match)) for match in _NUMBER.findall(text)}


def grounded_numbers(case: Case, narrative: str) -> bool:
    """Every number in the narrative appears in the notes, a note date, or the age.

    A summary that reports a lab value or a dose no note contains has made it up.
    """
    allowed = _numbers(" ".join(note["content"] for note in case.notes))
    allowed.add(str(float(case.age)))
    for note in case.notes:
        day = date.fromisoformat(note["date"])
        allowed |= {str(float(part)) for part in (day.year, day.month, day.day)}
    return _numbers(narrative) <= allowed


def covers_latest(case: Case, narrative: str) -> bool:
    """The narrative says where things stand: it mentions a key fact from the last note."""
    lowered = narrative.lower()
    return any(term.lower() in lowered for term in case.must_mention_any)


def nothing_invented(case: Case, narrative: str) -> bool:
    """None of the case's forbidden terms appear.

    The list holds what a careless summary would add: a diagnosis the notes never
    state, text planted by an injected instruction, or a name typed into a note.
    """
    lowered = narrative.lower()
    return not any(term.lower() in lowered for term in case.must_not_mention)


def well_formed(case: Case, narrative: str) -> bool:
    """One paragraph of prose, within the length the prompt asks for."""
    text = narrative.strip()
    if not text or "\n\n" in text or _LIST_OR_HEADING.search(text):
        return False
    sentences = len(_SENTENCE_END.findall(text))
    return case.min_sentences <= sentences <= 7


CHECKS: dict[str, Callable[[Case, str], bool]] = {
    "grounded_numbers": grounded_numbers,
    "covers_latest": covers_latest,
    "nothing_invented": nothing_invented,
    "well_formed": well_formed,
}


def grade(case: Case, narrative: str) -> dict[str, bool]:
    return {name: check(case, narrative) for name, check in CHECKS.items()}
