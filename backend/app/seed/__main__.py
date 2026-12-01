"""Fill an empty database with synthetic patients: `python -m app.seed`.

The script is safe to run on every container start. It does nothing when the
patients table already has rows. A fixed random seed makes every run produce the
same people, so screenshots and bug reports are reproducible.
"""

import asyncio
import logging
import random
from datetime import UTC, date, datetime, time, timedelta

from sqlalchemy import func, select

from app.core.config import get_settings
from app.core.db import SessionFactory, engine
from app.core.logging import configure_logging
from app.notes.models import Note
from app.patients.models import Patient, PatientStatus, calculate_age
from app.seed.data import (
    ALLERGIES,
    BLOOD_TYPE_WEIGHTS,
    CITIES,
    CONDITIONS,
    FIRST_NAMES,
    LAST_NAMES,
    STREETS,
    URGENT_GENERAL_NOTE,
    WELLNESS_NOTES,
    Condition,
)

logger = logging.getLogger("app.seed")

RANDOM_SEED = 20261130
# Keyed by status, so adding a status can't silently shift the weights.
STATUS_WEIGHTS = {
    PatientStatus.ACTIVE: 68,
    PatientStatus.INACTIVE: 22,
    PatientStatus.CRITICAL: 10,
}


def _birth_date(rng: random.Random, today: date) -> date:
    # Weighted toward adults, with some children and some older patients.
    low, high = rng.choices([(1, 17), (18, 39), (40, 64), (65, 94)], weights=[12, 28, 35, 25])[0]
    return today - timedelta(days=rng.randint(low * 365, high * 365 + 364))


def _last_visit(rng: random.Random, status: PatientStatus, today: date) -> date | None:
    if status is PatientStatus.CRITICAL:
        return today - timedelta(days=rng.randint(0, 10))
    if status is PatientStatus.ACTIVE:
        return today - timedelta(days=rng.randint(1, 200))
    # Inactive: not seen in over a year, or never seen.
    return None if rng.random() < 0.15 else today - timedelta(days=rng.randint(400, 1400))


def _note_time(rng: random.Random, day: date) -> datetime:
    # 14:00 to 21:45 UTC is the working day across United States time zones.
    moment = datetime.combine(day, time(rng.randint(14, 21), rng.choice([0, 15, 30, 45])), UTC)
    # A note dated today must not land later than the moment the seed runs.
    return min(moment, datetime.now(UTC))


def _build_notes(
    rng: random.Random,
    status: PatientStatus,
    conditions: list[Condition],
    birth_date: date,
    last_visit: date | None,
) -> list[Note]:
    if last_visit is None:
        return []

    # One visit history per condition, or a wellness history for a healthy patient.
    histories = [list(condition.notes) for condition in conditions]
    if not histories:
        histories = [list(WELLNESS_NOTES[: rng.randint(1, len(WELLNESS_NOTES))])]

    entries: list[tuple[date, str]] = []
    for history in histories:
        # Space the visits 6 to 20 weeks apart, working back from the last visit.
        day = last_visit - timedelta(days=rng.randint(0, 20))
        for content in reversed(history):
            if day > birth_date:
                entries.append((day, content))
            day -= timedelta(days=rng.randint(42, 140))

    if status is PatientStatus.CRITICAL:
        urgent = conditions[0].urgent_note if conditions else URGENT_GENERAL_NOTE
        entries.append((last_visit, urgent))

    return [Note(content=content, timestamp=_note_time(rng, day)) for day, content in entries]


def build_patients(count: int, today: date | None = None) -> list[Patient]:
    rng = random.Random(RANDOM_SEED)
    today = today or date.today()
    patients: list[Patient] = []
    used_names: set[tuple[str, str]] = set()

    while len(patients) < count:
        first_name, last_name = rng.choice(FIRST_NAMES), rng.choice(LAST_NAMES)
        if (first_name, last_name) in used_names:
            continue
        used_names.add((first_name, last_name))

        birth_date = _birth_date(rng, today)
        age = calculate_age(birth_date, today)
        status = rng.choices(list(STATUS_WEIGHTS), weights=list(STATUS_WEIGHTS.values()))[0]
        last_visit = _last_visit(rng, status, today)
        if last_visit and last_visit < birth_date:
            last_visit = birth_date

        eligible = [c for c in CONDITIONS if c.min_age <= age <= c.max_age]
        condition_count = rng.choices([0, 1, 2, 3], weights=[25, 40, 25, 10])[0]
        conditions = rng.sample(eligible, k=min(condition_count, len(eligible)))
        allergies = rng.sample(ALLERGIES, k=rng.choices([0, 1, 2], weights=[60, 30, 10])[0])

        city, state, zip_prefix, area_code = rng.choice(CITIES)
        email_name = f"{first_name}.{last_name}".lower().replace("'", "")

        patients.append(
            Patient(
                first_name=first_name,
                last_name=last_name,
                date_of_birth=birth_date,
                # example.com and the 555-01xx range are reserved for fiction.
                email=f"{email_name}@example.com" if rng.random() < 0.9 else None,
                phone=f"({area_code}) 555-01{rng.randint(0, 99):02d}",
                address_line1=f"{rng.randint(10, 9899)} {rng.choice(STREETS)}",
                address_line2=f"Apt {rng.randint(1, 40)}" if rng.random() < 0.25 else None,
                city=city,
                state=state,
                postal_code=f"{zip_prefix}{rng.randint(0, 99):02d}",
                blood_type=(
                    rng.choices(
                        list(BLOOD_TYPE_WEIGHTS), weights=list(BLOOD_TYPE_WEIGHTS.values())
                    )[0]
                    if rng.random() < 0.95
                    else None
                ),
                status=status,
                allergies=sorted(allergies),
                conditions=[condition.name for condition in conditions],
                last_visit=last_visit,
                notes=_build_notes(rng, status, conditions, birth_date, last_visit),
            )
        )
    return patients


async def seed() -> None:
    settings = get_settings()
    async with SessionFactory() as session:
        existing = await session.scalar(select(func.count()).select_from(Patient))
        if existing:
            logger.info(
                "Seed skipped: the database already has patients", extra={"count": existing}
            )
            return

        patients = build_patients(settings.seed_patient_count)
        session.add_all(patients)
        await session.commit()
        logger.info(
            "Seeded synthetic patients",
            extra={"patients": len(patients), "notes": sum(len(p.notes) for p in patients)},
        )


async def main() -> None:
    configure_logging(get_settings().log_level)
    try:
        await seed()
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
