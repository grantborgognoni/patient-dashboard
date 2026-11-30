from fastapi import APIRouter

from app.core.db import SessionDep
from app.core.errors import ERROR_RESPONSES
from app.patients.router import PatientDep
from app.summary.schemas import PatientSummary
from app.summary.service import LlmWriterDep, build_summary

router = APIRouter(prefix="/patients/{patient_id}/summary", tags=["summary"])


@router.get("", responses={404: ERROR_RESPONSES[404]})
async def get_patient_summary(
    patient: PatientDep, session: SessionDep, llm_writer: LlmWriterDep
) -> PatientSummary:
    return await build_summary(session, patient, llm_writer)
