from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response, status

from app.core.db import SessionDep
from app.core.errors import (
    NOT_FOUND_RESPONSE,
    VALIDATION_ERROR_RESPONSE,
    ErrorCode,
    NotFoundError,
)
from app.core.pagination import Page
from app.core.schemas import parse_id
from app.patients import repository
from app.patients.models import Patient
from app.patients.schemas import (
    PatientCreate,
    PatientListItem,
    PatientListParams,
    PatientRead,
    PatientStats,
    PatientUpdate,
)

router = APIRouter(prefix="/patients", tags=["patients"], responses=VALIDATION_ERROR_RESPONSE)


async def get_patient_or_404(patient_id: str, session: SessionDep) -> Patient:
    parsed_id = parse_id(patient_id)
    patient = await repository.get_patient(session, parsed_id) if parsed_id else None
    if patient is None:
        raise NotFoundError("Patient not found.", ErrorCode.PATIENT_NOT_FOUND)
    return patient


PatientDep = Annotated[Patient, Depends(get_patient_or_404)]


@router.get("")
async def list_patients(
    params: Annotated[PatientListParams, Query()], session: SessionDep
) -> Page[PatientListItem]:
    """List patients, one page at a time. An unknown query parameter is a 422."""
    patients, total = await repository.list_patients(session, params)
    return Page[PatientListItem](
        items=[PatientListItem.model_validate(patient) for patient in patients],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


# Declared before "/{patient_id}" so "stats" is not parsed as a patient ID.
@router.get("/stats")
async def get_patient_stats(session: SessionDep) -> PatientStats:
    """Counts for the dashboard: the total, and one count per status."""
    return await repository.get_stats(session)


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=PatientRead,
)
async def create_patient(data: PatientCreate, session: SessionDep, response: Response) -> Patient:
    """Create a patient. Only the name and date of birth are required."""
    patient = await repository.create_patient(session, data)
    response.headers["Location"] = f"/patients/{patient.id}"
    return patient


@router.get("/{patient_id}", response_model=PatientRead, responses=NOT_FOUND_RESPONSE)
async def get_patient(patient: PatientDep) -> Patient:
    """Return one patient. A malformed ID is a 404, like an unknown one."""
    return patient


@router.put("/{patient_id}", response_model=PatientRead, responses=NOT_FOUND_RESPONSE)
async def update_patient(patient: PatientDep, data: PatientUpdate, session: SessionDep) -> Patient:
    """Replace the whole record. Every field is required: an omitted one is a 422,
    never a silent erase."""
    return await repository.update_patient(session, patient, data)


@router.delete(
    "/{patient_id}", status_code=status.HTTP_204_NO_CONTENT, responses=NOT_FOUND_RESPONSE
)
async def delete_patient(patient: PatientDep, session: SessionDep) -> None:
    """Delete a patient and their notes."""
    await repository.delete_patient(session, patient)
