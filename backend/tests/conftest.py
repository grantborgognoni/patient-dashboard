"""Test setup.

The tests run against a real Postgres, not SQLite. The schema uses arrays, a
generated column and a trigram index, and a test that passes on a different
engine proves nothing about them. The schema comes from the Alembic migration,
so every test run also tests the migration.
"""

import os
from collections.abc import Iterator
from typing import Any

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url

TEST_DATABASE_URL = os.environ.get(
    "TEST_DATABASE_URL", "postgresql+psycopg://postgres:postgres@localhost:5433/patients_test"
)
# Must be set before the app is imported, because the engine is built at import.
os.environ["DATABASE_URL"] = TEST_DATABASE_URL
os.environ["ANTHROPIC_API_KEY"] = ""

from alembic.config import Config  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from alembic import command  # noqa: E402
from app.core.db import SessionDep  # noqa: E402
from app.main import app  # noqa: E402
from app.patients.models import Patient  # noqa: E402
from app.patients.router import get_patient_or_404  # noqa: E402
from app.summary.service import get_llm_writer  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def database() -> Iterator[None]:
    url = make_url(TEST_DATABASE_URL)
    admin = create_engine(url.set(database="postgres"), isolation_level="AUTOCOMMIT")
    with admin.connect() as connection:
        connection.execute(text(f'DROP DATABASE IF EXISTS "{url.database}" WITH (FORCE)'))
        connection.execute(text(f'CREATE DATABASE "{url.database}"'))
    admin.dispose()

    config = Config("alembic.ini")
    config.set_main_option("sqlalchemy.url", url.render_as_string(hide_password=False))
    command.upgrade(config, "head")
    yield


@pytest.fixture(scope="session")
def _client(database: None) -> Iterator[TestClient]:
    # One client for the session keeps one event loop, which the async engine needs.
    with TestClient(app, raise_server_exceptions=False) as client:
        yield client


@pytest.fixture
def client(_client: TestClient) -> Iterator[TestClient]:
    yield _client
    app.dependency_overrides.clear()
    get_llm_writer.cache_clear()
    engine = create_engine(TEST_DATABASE_URL)
    with engine.begin() as connection:
        connection.execute(text("TRUNCATE patients CASCADE"))
    engine.dispose()


def patient_payload(**overrides: Any) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "first_name": "Maria",
        "last_name": "Alvarez",
        "date_of_birth": "1972-03-14",
        "email": "maria.alvarez@example.com",
        "phone": "(901) 555-0142",
        "address_line1": "12 Maple Street",
        "address_line2": None,
        "city": "Memphis",
        "state": "TN",
        "postal_code": "38104",
        "blood_type": "O+",
        "status": "active",
        "allergies": ["Penicillin"],
        "conditions": ["Hypertension"],
        "last_visit": "2026-10-01",
    }
    payload.update(overrides)
    return payload


@pytest.fixture
def make_patient(client: TestClient) -> Any:
    def _make(**overrides: Any) -> dict[str, Any]:
        response = client.post("/patients", json=patient_payload(**overrides))
        assert response.status_code == 201, response.text
        return response.json()  # type: ignore[no-any-return]

    return _make


@pytest.fixture
def patient_deleted_mid_request(client: TestClient) -> None:
    """Make every request lose a race with a delete.

    The request loads the patient, then another connection deletes the row before
    the handler writes. Two real requests can interleave this way.
    """

    async def load_then_delete(patient_id: str, session: SessionDep) -> Patient:
        patient = await get_patient_or_404(patient_id, session)
        engine = create_engine(TEST_DATABASE_URL)
        with engine.begin() as connection:
            connection.execute(text("DELETE FROM patients WHERE id = :id"), {"id": patient.id})
        engine.dispose()
        return patient

    app.dependency_overrides[get_patient_or_404] = load_then_delete
