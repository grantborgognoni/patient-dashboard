"""Every SQL statement about patients. Routers call these and stay free of SQL."""

import uuid
from datetime import date, timedelta
from typing import Any

from sqlalchemy import Select, UnaryExpression, case, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import InstrumentedAttribute
from sqlalchemy.orm.exc import StaleDataError
from sqlalchemy.sql.elements import Case

from app.core.errors import ErrorCode, NotFoundError
from app.patients.models import Patient, PatientStatus
from app.patients.schemas import (
    PatientCreate,
    PatientListParams,
    PatientSort,
    PatientStats,
    PatientUpdate,
    SortOrder,
)

# Sorting by status means sorting by urgency, not by the alphabet.
_STATUS_RANK = case(
    {PatientStatus.CRITICAL.value: 0, PatientStatus.ACTIVE.value: 1},
    value=Patient.status,
    else_=2,
)


def _escape_like(term: str) -> str:
    """Make `%` and `_` in user input match literally."""
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _filtered(params: PatientListParams) -> Select[Patient]:
    statement = select(Patient)
    if params.q:
        # Every word must match, in any order, so "smith jo" finds "John Smith".
        for word in params.q.lower().split():
            statement = statement.where(
                Patient.search_text.like(f"%{_escape_like(word)}%", escape="\\")
            )
    if params.status:
        statement = statement.where(Patient.status.in_([s.value for s in params.status]))
    return statement


def _ordering(sort: PatientSort, order: SortOrder) -> list[UnaryExpression[Any]]:
    descending = order is SortOrder.DESC
    columns: list[InstrumentedAttribute[Any] | Case[Any]]
    if sort is PatientSort.NAME:
        columns = [Patient.last_name, Patient.first_name]
    elif sort is PatientSort.AGE:
        # The youngest patient has the latest date of birth, so flip the direction.
        columns = [Patient.date_of_birth]
        descending = not descending
    elif sort is PatientSort.LAST_VISIT:
        columns = [Patient.last_visit]
    elif sort is PatientSort.STATUS:
        columns = [_STATUS_RANK, Patient.last_name, Patient.first_name]
    else:
        columns = [Patient.created_at]

    clauses: list[UnaryExpression[Any]] = [
        (column.desc() if descending else column.asc()).nulls_last() for column in columns
    ]
    # A unique final key keeps the order stable, so a row can't appear on two pages.
    clauses.append(Patient.id.asc())
    return clauses


async def list_patients(
    session: AsyncSession, params: PatientListParams
) -> tuple[list[Patient], int]:
    filtered = _filtered(params)

    total = await session.scalar(select(func.count()).select_from(filtered.subquery()))

    rows = await session.scalars(
        filtered.order_by(*_ordering(params.sort, params.order))
        .limit(params.page_size)
        .offset((params.page - 1) * params.page_size)
    )
    return list(rows), total or 0


async def get_patient(session: AsyncSession, patient_id: uuid.UUID) -> Patient | None:
    return await session.get(Patient, patient_id)


async def create_patient(session: AsyncSession, data: PatientCreate) -> Patient:
    patient = Patient(**data.model_dump())
    session.add(patient)
    await session.commit()
    # Load the values Postgres generated: id, mrn, timestamps and search_text.
    await session.refresh(patient)
    return patient


async def update_patient(session: AsyncSession, patient: Patient, data: PatientUpdate) -> Patient:
    for field, value in data.model_dump().items():
        setattr(patient, field, value)
    try:
        # Flush, reload, then commit. The UPDATE locks the row, so a concurrent
        # delete waits for the commit and can't remove the row before the reload.
        await session.flush()
    except StaleDataError as exc:
        # Another request deleted this patient after this one loaded it.
        raise NotFoundError("Patient not found.", ErrorCode.PATIENT_NOT_FOUND) from exc
    await session.refresh(patient)
    await session.commit()
    return patient


async def delete_patient(session: AsyncSession, patient: Patient) -> None:
    await session.delete(patient)
    await session.commit()


async def get_stats(session: AsyncSession) -> PatientStats:
    counts = await session.execute(select(Patient.status, func.count()).group_by(Patient.status))
    by_status = {status: 0 for status in PatientStatus}
    for status, count in counts:
        by_status[PatientStatus(status)] = count

    seen_recently = await session.scalar(
        select(func.count())
        .select_from(Patient)
        .where(Patient.last_visit >= date.today() - timedelta(days=30))
    )
    return PatientStats(
        total=sum(by_status.values()),
        by_status=by_status,
        seen_last_30_days=seen_recently or 0,
    )
