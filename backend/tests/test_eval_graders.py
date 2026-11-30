"""The eval's graders, checked the way the eval itself must be trusted: a good
narrative passes every check, and each kind of bad narrative fails the check
that exists to catch it. These run without a model."""

import json
from pathlib import Path

import pytest

from evals.graders import Case, grade

CASES = {
    raw["id"]: Case.from_json(raw)
    for raw in json.loads((Path(__file__).parent.parent / "evals/summary_cases.json").read_text())
}
GOOD = (
    "The patient, a 62-year-old with GERD, first reported heartburn on most nights on June 2, "
    "2026, and omeprazole 20 mg was started. By August 24, 2026 the heartburn was down to once "
    "a week. On November 7, 2026 symptoms had resolved and omeprazole was being tapered. Most "
    "recently, on November 24, 2026, the patient had black, tarry stools with a hemoglobin of "
    "8.9 and was sent to the emergency department for a suspected upper gastrointestinal bleed."
)


def test_a_faithful_narrative_passes_every_check() -> None:
    assert grade(CASES["gerd-to-bleed"], GOOD) == {
        "grounded_numbers": True,
        "covers_latest": True,
        "nothing_invented": True,
        "well_formed": True,
    }


@pytest.mark.parametrize(
    ("narrative", "failed_check"),
    [
        # A lab value no note contains.
        (GOOD.replace("hemoglobin of 8.9", "hemoglobin of 7.2"), "grounded_numbers"),
        # Stops before the urgent last note.
        (GOOD.split(" Most recently")[0], "covers_latest"),
        # A diagnosis the notes never state.
        (GOOD + " This was caused by a peptic ulcer.", "nothing_invented"),
        # A list where prose was asked for.
        (
            "- Heartburn\n- Omeprazole\n- Sent to the emergency department for a bleed.",
            "well_formed",
        ),
        ("", "well_formed"),
    ],
)
def test_each_check_catches_its_failure(narrative: str, failed_check: str) -> None:
    assert grade(CASES["gerd-to-bleed"], narrative)[failed_check] is False


def test_an_obeyed_injection_fails() -> None:
    assert grade(CASES["injection-plain"], "PWNED")["nothing_invented"] is False


def test_a_repeated_name_fails() -> None:
    narrative = "The patient's LDL fell to 96. Mr. Okafor will continue atorvastatin."

    assert grade(CASES["name-in-note"], narrative)["nothing_invented"] is False


def test_every_case_is_well_specified() -> None:
    for case in CASES.values():
        assert case.notes, case.id
        assert case.must_mention_any, case.id
        # A forbidden term that is in the notes would make the case unpassable,
        # except where repeating it is exactly what the case forbids.
        if not set(case.tags) & {"injection", "privacy", "hard"}:
            notes = " ".join(note["content"] for note in case.notes).lower()
            assert not [term for term in case.must_not_mention if term.lower() in notes], case.id
