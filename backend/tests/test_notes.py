import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient


def test_adds_a_note_with_a_timestamp(client: TestClient, make_patient: Any) -> None:
    patient = make_patient()

    response = client.post(
        f"/patients/{patient['id']}/notes",
        json={"content": "  BP 128/80.  ", "timestamp": "2026-10-01T14:30:00-05:00"},
    )

    assert response.status_code == 201
    body = response.json()
    assert body["content"] == "BP 128/80."
    assert body["patient_id"] == patient["id"]
    assert datetime.fromisoformat(body["timestamp"]) == datetime(2026, 10, 1, 19, 30, tzinfo=UTC)
    # A single note has no URL of its own, so the response names none.
    assert "Location" not in response.headers


def test_timestamp_defaults_to_the_current_time(client: TestClient, make_patient: Any) -> None:
    patient = make_patient()

    response = client.post(f"/patients/{patient['id']}/notes", json={"content": "Seen today."})

    written = datetime.fromisoformat(response.json()["timestamp"])
    assert abs(datetime.now(UTC) - written) < timedelta(seconds=10)


def test_accepts_text_as_another_name_for_content(client: TestClient, make_patient: Any) -> None:
    patient = make_patient()

    response = client.post(
        f"/patients/{patient['id']}/notes",
        json={"text": "BP 128/80.", "timestamp": "2026-10-01T14:30:00Z"},
    )

    assert response.status_code == 201
    assert response.json()["content"] == "BP 128/80."


def test_a_timestamp_without_an_offset_is_read_as_utc(
    client: TestClient, make_patient: Any
) -> None:
    patient = make_patient()

    response = client.post(
        f"/patients/{patient['id']}/notes",
        json={"content": "Seen.", "timestamp": "2026-10-01T14:30:00"},
    )

    assert response.status_code == 201
    written = datetime.fromisoformat(response.json()["timestamp"])
    assert written == datetime(2026, 10, 1, 14, 30, tzinfo=UTC)


def test_a_malformed_note_id_is_404(client: TestClient, make_patient: Any) -> None:
    patient = make_patient()

    response = client.delete(f"/patients/{patient['id']}/notes/7")

    assert response.status_code == 404
    assert response.json()["code"] == "NOTE_NOT_FOUND"


@pytest.mark.parametrize(
    ("payload", "field"),
    [
        ({"content": "   "}, "content"),
        ({}, "content"),
        ({"content": "x" * 10_001}, "content"),
        ({"content": "ok", "timestamp": "yesterday"}, "timestamp"),
        ({"content": "ok", "timestamp": "2999-01-01T00:00:00Z"}, "timestamp"),
        ({"content": "ok", "author": "me"}, "author"),
    ],
)
def test_rejects_an_invalid_note(
    client: TestClient, make_patient: Any, payload: dict[str, Any], field: str
) -> None:
    patient = make_patient()

    response = client.post(f"/patients/{patient['id']}/notes", json=payload)

    assert response.status_code == 422
    assert response.json()["details"][0]["field"] == field


def test_lists_notes_newest_first(client: TestClient, make_patient: Any) -> None:
    patient = make_patient()
    for day in ("2026-03-01", "2026-09-01", "2026-06-01"):
        client.post(
            f"/patients/{patient['id']}/notes",
            json={"content": f"Visit on {day}.", "timestamp": f"{day}T10:00:00Z"},
        )

    response = client.get(f"/patients/{patient['id']}/notes")

    assert response.status_code == 200
    assert [note["content"] for note in response.json()] == [
        "Visit on 2026-09-01.",
        "Visit on 2026-06-01.",
        "Visit on 2026-03-01.",
    ]


def test_notes_for_an_unknown_patient_are_404(client: TestClient) -> None:
    missing = uuid.uuid4()

    assert client.get(f"/patients/{missing}/notes").status_code == 404
    response = client.post(f"/patients/{missing}/notes", json={"content": "Hello."})
    assert response.status_code == 404
    assert response.json()["code"] == "PATIENT_NOT_FOUND"


def test_deletes_a_note(client: TestClient, make_patient: Any) -> None:
    patient = make_patient()
    note = client.post(f"/patients/{patient['id']}/notes", json={"content": "Remove me."}).json()

    response = client.delete(f"/patients/{patient['id']}/notes/{note['id']}")

    assert response.status_code == 204
    assert client.get(f"/patients/{patient['id']}/notes").json() == []
    again = client.delete(f"/patients/{patient['id']}/notes/{note['id']}")
    assert again.status_code == 404
    assert again.json()["code"] == "NOTE_NOT_FOUND"


def test_a_note_cannot_be_deleted_through_another_patient(
    client: TestClient, make_patient: Any
) -> None:
    owner = make_patient(first_name="Owner")
    other = make_patient(first_name="Other")
    note = client.post(f"/patients/{owner['id']}/notes", json={"content": "Private."}).json()

    response = client.delete(f"/patients/{other['id']}/notes/{note['id']}")

    assert response.status_code == 404
    assert len(client.get(f"/patients/{owner['id']}/notes").json()) == 1


@pytest.mark.parametrize(
    "timestamp", ["0001-01-01T00:00:00Z", "0001-01-01T00:00:00+14:00", "1899-12-31T23:59:59Z"]
)
def test_a_note_time_before_1900_is_rejected(
    client: TestClient, make_patient: Any, timestamp: str
) -> None:
    patient = make_patient()

    response = client.post(
        f"/patients/{patient['id']}/notes", json={"content": "Old.", "timestamp": timestamp}
    )

    assert response.status_code == 422
    assert response.json()["details"][0]["field"] == "timestamp"
    # Nothing was stored, so the patient's notes still load.
    assert client.get(f"/patients/{patient['id']}/notes").json() == []


def test_a_note_that_loses_a_race_with_a_patient_delete_is_not_found(
    client: TestClient, make_patient: Any, patient_deleted_mid_request: None
) -> None:
    patient = make_patient()

    response = client.post(f"/patients/{patient['id']}/notes", json={"content": "Too late."})

    assert response.status_code == 404
    assert response.json()["code"] == "PATIENT_NOT_FOUND"
