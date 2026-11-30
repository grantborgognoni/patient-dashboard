import logging
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.core.db import SessionDep
from app.main import app


def test_every_response_has_a_request_id(client: TestClient) -> None:
    response = client.get("/health")

    assert len(response.headers["X-Request-ID"]) == 32


def test_a_safe_incoming_request_id_is_kept(client: TestClient) -> None:
    response = client.get("/health", headers={"X-Request-ID": "trace-abc.123"})

    assert response.headers["X-Request-ID"] == "trace-abc.123"


def test_an_unsafe_incoming_request_id_is_replaced(client: TestClient) -> None:
    response = client.get("/health", headers={"X-Request-ID": 'x"} {"injected": true'})

    assert "injected" not in response.headers["X-Request-ID"]


def test_the_request_log_leaves_out_the_query_string(
    client: TestClient, make_patient: Any, caplog: pytest.LogCaptureFixture
) -> None:
    make_patient()

    with caplog.at_level(logging.INFO, logger="app.request"):
        client.get("/patients", params={"q": "Alvarez"})

    record = caplog.records[-1]
    assert record.__dict__["method"] == "GET"
    assert record.__dict__["path"] == "/patients"
    assert record.__dict__["status"] == 200
    assert record.__dict__["duration_ms"] >= 0
    assert "Alvarez" not in str(record.__dict__)


def test_the_request_log_records_the_route_template(
    client: TestClient, make_patient: Any, caplog: pytest.LogCaptureFixture
) -> None:
    patient = make_patient()

    with caplog.at_level(logging.INFO, logger="app.request"):
        client.get(f"/patients/{patient['id']}")

    assert caplog.records[-1].__dict__["route"] == "/patients/{patient_id}"


def test_unknown_route_uses_the_error_envelope(client: TestClient) -> None:
    response = client.get("/nope")

    assert response.status_code == 404
    assert response.json()["code"] == "NOT_FOUND"


def test_wrong_method_uses_the_error_envelope(client: TestClient) -> None:
    response = client.patch("/patients")

    assert response.status_code == 405
    assert response.json()["code"] == "METHOD_NOT_ALLOWED"


def test_malformed_json_is_a_validation_error(client: TestClient) -> None:
    response = client.post(
        "/patients", content="{not json", headers={"Content-Type": "application/json"}
    )

    assert response.status_code == 422
    assert response.json()["code"] == "VALIDATION_ERROR"


def test_an_unexpected_error_is_a_500_that_leaks_nothing(
    client: TestClient, caplog: pytest.LogCaptureFixture
) -> None:
    @app.get("/_boom")
    async def boom() -> None:
        raise RuntimeError("something broke")

    try:
        with caplog.at_level(logging.ERROR):
            response = client.get("/_boom")
    finally:
        app.router.routes.pop()

    assert response.status_code == 500
    body = response.json()
    assert body["code"] == "INTERNAL_ERROR"
    assert "something broke" not in response.text
    # The header and the body carry the same ID, and the log has it too.
    assert response.headers["X-Request-ID"] == body["request_id"]
    tracebacks = [record for record in caplog.records if record.exc_info]
    assert len(tracebacks) == 1


def test_a_database_error_does_not_log_the_statements_values(
    client: TestClient, caplog: pytest.LogCaptureFixture
) -> None:
    # Held in a variable: a traceback prints the failing source line, and the
    # value must not appear there for the assertion below to mean anything.
    name = "Maria Alvarez"

    @app.get("/_bad_query")
    async def bad_query(session: SessionDep) -> None:
        await session.execute(
            text("SELECT 1 FROM no_such_table WHERE name = :value"), [{"value": name}]
        )

    try:
        with caplog.at_level(logging.ERROR):
            response = client.get("/_bad_query")
    finally:
        app.router.routes.pop()

    assert response.status_code == 500
    assert name not in response.text
    assert "no_such_table" in caplog.text
    assert name not in caplog.text


def test_validation_messages_are_written_for_people(client: TestClient) -> None:
    response = client.post(
        "/patients",
        json={"first_name": "", "email": "nope", "status": "gone", "date_of_birth": "soon"},
    )

    messages = {detail["field"]: detail["message"] for detail in response.json()["details"]}
    assert messages["first_name"] == "This field is required."
    assert messages["last_name"] == "This field is required."
    assert messages["email"] == "Enter a valid email address."
    assert messages["date_of_birth"] == "Enter a valid date."
    assert messages["status"] == "Choose one of: 'active', 'inactive' or 'critical'."
