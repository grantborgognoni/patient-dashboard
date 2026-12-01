import uuid
from datetime import date, timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.patients.models import calculate_age
from tests.conftest import patient_payload


def names(response: Any) -> list[str]:
    return [item["first_name"] for item in response.json()["items"]]


class TestCreate:
    def test_creates_a_patient(self, client: TestClient) -> None:
        response = client.post("/patients", json=patient_payload())

        assert response.status_code == 201
        body = response.json()
        assert response.headers["Location"] == f"/patients/{body['id']}"
        assert body["mrn"].startswith("MRN-")
        assert body["age"] == calculate_age(date(1972, 3, 14))
        assert body["allergies"] == ["Penicillin"]

    def test_requires_only_name_and_date_of_birth(self, client: TestClient) -> None:
        response = client.post(
            "/patients",
            json={"first_name": "Sam", "last_name": "Lee", "date_of_birth": "2001-01-01"},
        )

        assert response.status_code == 201
        body = response.json()
        assert body["status"] == "active"
        assert body["allergies"] == []
        assert body["email"] is None

    def test_trims_text_and_stores_blank_optional_fields_as_null(self, client: TestClient) -> None:
        response = client.post(
            "/patients", json=patient_payload(first_name="  Maria ", email="", blood_type="")
        )

        body = response.json()
        assert body["first_name"] == "Maria"
        assert body["email"] is None
        assert body["blood_type"] is None

    def test_cleans_tag_lists(self, client: TestClient) -> None:
        response = client.post(
            "/patients", json=patient_payload(allergies=[" Latex ", "latex", "", "Peanuts"])
        )

        assert response.json()["allergies"] == ["Latex", "Peanuts"]

    @pytest.mark.parametrize(
        ("overrides", "field"),
        [
            ({"first_name": "  "}, "first_name"),
            ({"date_of_birth": (date.today() + timedelta(days=2)).isoformat()}, "date_of_birth"),
            ({"date_of_birth": "1850-01-01"}, "date_of_birth"),
            ({"date_of_birth": "not-a-date"}, "date_of_birth"),
            ({"email": "not-an-email"}, "email"),
            ({"phone": "call me"}, "phone"),
            ({"blood_type": "C+"}, "blood_type"),
            ({"status": "unknown"}, "status"),
            ({"last_visit": (date.today() + timedelta(days=2)).isoformat()}, "last_visit"),
            ({"allergies": ["x" * 101]}, "allergies"),
            ({"nickname": "Mari"}, "nickname"),
        ],
    )
    def test_rejects_invalid_fields(
        self, client: TestClient, overrides: dict[str, Any], field: str
    ) -> None:
        response = client.post("/patients", json=patient_payload(**overrides))

        assert response.status_code == 422
        body = response.json()
        assert body["code"] == "VALIDATION_ERROR"
        assert field in [detail["field"] for detail in body["details"]]
        assert all(detail["message"] for detail in body["details"])

    def test_rejects_a_last_visit_before_birth(self, client: TestClient) -> None:
        response = client.post(
            "/patients", json=patient_payload(date_of_birth="2000-01-01", last_visit="1999-01-01")
        )

        assert response.status_code == 422
        detail = response.json()["details"][0]
        assert "before the date of birth" in detail["message"]
        # The error names a field, so a form can show it beside the input.
        assert detail["field"] == "last_visit"

    def test_today_is_accepted_east_of_utc(self, client: TestClient) -> None:
        # In a time zone ahead of UTC, "today" is one day past the server's date.
        tomorrow = (date.today() + timedelta(days=1)).isoformat()

        response = client.post("/patients", json=patient_payload(last_visit=tomorrow))

        assert response.status_code == 201

    def test_rejects_a_null_character(self, client: TestClient, make_patient: Any) -> None:
        make_patient()

        created = client.post("/patients", json=patient_payload(first_name="Mar\x00ia"))
        searched = client.get("/patients", params={"q": "\x00"})

        assert created.status_code == 422
        assert created.json()["details"][0]["field"] == "first_name"
        assert searched.status_code == 422
        assert searched.json()["details"][0]["field"] == "q"

    def test_reports_every_invalid_field_at_once(self, client: TestClient) -> None:
        response = client.post("/patients", json={"email": "nope"})

        fields = {detail["field"] for detail in response.json()["details"]}
        assert {"first_name", "last_name", "date_of_birth", "email"} <= fields


class TestRead:
    def test_gets_a_patient(self, client: TestClient, make_patient: Any) -> None:
        patient = make_patient()

        response = client.get(f"/patients/{patient['id']}")

        assert response.status_code == 200
        assert response.json() == patient

    def test_unknown_patient_is_404(self, client: TestClient) -> None:
        response = client.get(f"/patients/{uuid.uuid4()}")

        assert response.status_code == 404
        body = response.json()
        assert body["code"] == "PATIENT_NOT_FOUND"
        assert body["request_id"] == response.headers["X-Request-ID"]

    @pytest.mark.parametrize("patient_id", ["42", "not-an-id", "999999999"])
    def test_malformed_id_is_404(self, client: TestClient, patient_id: str) -> None:
        response = client.get(f"/patients/{patient_id}")

        assert response.status_code == 404
        assert response.json()["code"] == "PATIENT_NOT_FOUND"

    def test_includes_the_full_name(self, client: TestClient, make_patient: Any) -> None:
        patient = make_patient(first_name="Maria", last_name="Alvarez")

        assert client.get(f"/patients/{patient['id']}").json()["name"] == "Maria Alvarez"


class TestList:
    def test_pages_do_not_overlap_and_cover_every_row(
        self, client: TestClient, make_patient: Any
    ) -> None:
        for index in range(25):
            make_patient(first_name=f"Patient{index:02d}", last_name="Same")

        seen: list[str] = []
        for page in (1, 2, 3):
            response = client.get("/patients", params={"page": page, "page_size": 10})
            body = response.json()
            assert body["total"] == 25
            assert body["pages"] == 3
            seen += [item["id"] for item in body["items"]]

        assert len(seen) == 25
        assert len(set(seen)) == 25

    def test_a_page_past_the_end_is_empty_not_an_error(
        self, client: TestClient, make_patient: Any
    ) -> None:
        make_patient()

        response = client.get("/patients", params={"page": 9})

        assert response.status_code == 200
        assert response.json()["items"] == []
        assert response.json()["total"] == 1

    def test_list_items_are_slim(self, client: TestClient, make_patient: Any) -> None:
        make_patient()

        item = client.get("/patients").json()["items"][0]

        assert set(item) == {
            "id", "mrn", "name", "first_name", "last_name", "date_of_birth", "status",
            "last_visit", "age",
        }  # fmt: skip

    def test_search_matches_name_record_number_and_email(
        self, client: TestClient, make_patient: Any
    ) -> None:
        maria = make_patient(first_name="Maria", last_name="Alvarez", email="m.a@example.com")
        make_patient(first_name="John", last_name="Smith", email="john@example.com")

        assert names(client.get("/patients", params={"q": "alva"})) == ["Maria"]
        assert names(client.get("/patients", params={"q": "SMITH jo"})) == ["John"]
        assert names(client.get("/patients", params={"q": maria["mrn"]})) == ["Maria"]
        assert names(client.get("/patients", params={"q": "m.a@"})) == ["Maria"]
        assert names(client.get("/patients", params={"q": "zzz"})) == []

    def test_search_treats_wildcards_as_plain_text(
        self, client: TestClient, make_patient: Any
    ) -> None:
        make_patient()

        assert client.get("/patients", params={"q": "%"}).json()["total"] == 0
        assert client.get("/patients", params={"q": "_"}).json()["total"] == 0

    def test_filters_by_one_or_more_statuses(self, client: TestClient, make_patient: Any) -> None:
        make_patient(first_name="A", status="active")
        make_patient(first_name="I", status="inactive")
        make_patient(first_name="C", status="critical")

        one = client.get("/patients", params={"status": "critical"})
        two = client.get("/patients", params={"status": ["critical", "inactive"], "sort": "status"})

        assert names(one) == ["C"]
        assert names(two) == ["C", "I"]

    def test_sorts_by_name_by_default(self, client: TestClient, make_patient: Any) -> None:
        make_patient(first_name="Zed", last_name="Adams")
        make_patient(first_name="Amy", last_name="Baker")
        make_patient(first_name="Amy", last_name="Adams")

        assert names(client.get("/patients")) == ["Amy", "Zed", "Amy"]

    def test_sorts_by_age(self, client: TestClient, make_patient: Any) -> None:
        make_patient(first_name="Old", date_of_birth="1940-01-01")
        make_patient(first_name="Young", date_of_birth="2015-01-01")
        make_patient(first_name="Middle", date_of_birth="1980-01-01")

        ascending = client.get("/patients", params={"sort": "age"})
        descending = client.get("/patients", params={"sort": "age", "order": "desc"})

        assert names(ascending) == ["Young", "Middle", "Old"]
        assert names(descending) == ["Old", "Middle", "Young"]

    def test_patients_never_seen_sort_last_in_both_directions(
        self, client: TestClient, make_patient: Any
    ) -> None:
        make_patient(first_name="Never", last_visit=None)
        make_patient(first_name="Recent", last_visit="2026-10-01")
        make_patient(first_name="Earlier", last_visit="2025-01-01")

        ascending = client.get("/patients", params={"sort": "last_visit"})
        descending = client.get("/patients", params={"sort": "last_visit", "order": "desc"})

        assert names(ascending) == ["Earlier", "Recent", "Never"]
        assert names(descending) == ["Recent", "Earlier", "Never"]

    def test_status_sort_puts_critical_first(self, client: TestClient, make_patient: Any) -> None:
        make_patient(first_name="I", status="inactive")
        make_patient(first_name="A", status="active")
        make_patient(first_name="C", status="critical")

        assert names(client.get("/patients", params={"sort": "status"})) == ["C", "A", "I"]

    @pytest.mark.parametrize(
        "params",
        [{"page": 0}, {"page_size": 101}, {"sort": "ssn"}, {"order": "up"}, {"colour": "red"}],
    )
    def test_rejects_invalid_query_parameters(
        self, client: TestClient, params: dict[str, Any]
    ) -> None:
        response = client.get("/patients", params=params)

        assert response.status_code == 422
        assert response.json()["code"] == "VALIDATION_ERROR"


class TestUpdate:
    def test_replaces_the_record(self, client: TestClient, make_patient: Any) -> None:
        patient = make_patient()

        response = client.put(
            f"/patients/{patient['id']}",
            json=patient_payload(last_name="Alvarez-Reyes", status="critical", allergies=[]),
        )

        assert response.status_code == 200
        body = response.json()
        assert body["last_name"] == "Alvarez-Reyes"
        assert body["status"] == "critical"
        assert body["allergies"] == []
        assert body["mrn"] == patient["mrn"]
        assert body["updated_at"] > patient["updated_at"]

    def test_search_follows_an_update(self, client: TestClient, make_patient: Any) -> None:
        patient = make_patient(last_name="Alvarez")

        client.put(f"/patients/{patient['id']}", json=patient_payload(last_name="Okafor"))

        assert client.get("/patients", params={"q": "okafor"}).json()["total"] == 1
        assert client.get("/patients", params={"q": "alvarez@"}).json()["total"] == 1
        assert client.get("/patients", params={"q": "maria alvarez m"}).json()["total"] == 1

    def test_an_omitted_field_is_rejected_and_nothing_is_erased(
        self, client: TestClient, make_patient: Any
    ) -> None:
        patient = make_patient(allergies=["Penicillin"])
        payload = patient_payload()
        del payload["allergies"]

        response = client.put(f"/patients/{patient['id']}", json=payload)

        assert response.status_code == 422
        assert response.json()["details"][0]["field"] == "allergies"
        assert client.get(f"/patients/{patient['id']}").json()["allergies"] == ["Penicillin"]

    def test_accepts_the_record_as_get_returned_it(
        self, client: TestClient, make_patient: Any
    ) -> None:
        patient = make_patient()
        fetched = client.get(f"/patients/{patient['id']}").json()

        # The body carries read-only fields: id, mrn, name, age and both timestamps.
        response = client.put(f"/patients/{patient['id']}", json={**fetched, "city": "Nashville"})

        assert response.status_code == 200
        assert response.json()["city"] == "Nashville"
        assert response.json()["mrn"] == patient["mrn"]

    def test_a_misspelled_field_still_fails(self, client: TestClient, make_patient: Any) -> None:
        patient = make_patient()
        payload = patient_payload()
        payload["allergys"] = payload.pop("allergies")

        response = client.put(f"/patients/{patient['id']}", json=payload)

        assert response.status_code == 422
        assert response.json()["details"][0]["field"] == "allergies"

    def test_unknown_patient_is_404(self, client: TestClient) -> None:
        response = client.put(f"/patients/{uuid.uuid4()}", json=patient_payload())

        assert response.status_code == 404


class TestDelete:
    def test_deletes_a_patient_and_their_notes(self, client: TestClient, make_patient: Any) -> None:
        patient = make_patient()
        client.post(f"/patients/{patient['id']}/notes", json={"content": "Seen today."})

        response = client.delete(f"/patients/{patient['id']}")

        assert response.status_code == 204
        assert response.content == b""
        assert client.get(f"/patients/{patient['id']}").status_code == 404
        assert client.get(f"/patients/{patient['id']}/notes").status_code == 404

    def test_deleting_twice_is_404(self, client: TestClient, make_patient: Any) -> None:
        patient = make_patient()
        client.delete(f"/patients/{patient['id']}")

        assert client.delete(f"/patients/{patient['id']}").status_code == 404


class TestStats:
    def test_counts_patients_by_status(self, client: TestClient, make_patient: Any) -> None:
        recent = (date.today() - timedelta(days=3)).isoformat()
        make_patient(status="active", last_visit=recent)
        make_patient(status="active", last_visit="2020-01-01")
        make_patient(status="critical", last_visit=None)

        response = client.get("/patients/stats")

        assert response.status_code == 200
        assert response.json() == {
            "total": 3,
            "by_status": {"active": 2, "inactive": 0, "critical": 1},
            "seen_last_30_days": 1,
        }


class TestAge:
    @pytest.mark.parametrize(
        ("today", "expected"),
        [(date(2026, 3, 13), 53), (date(2026, 3, 14), 54), (date(2026, 12, 31), 54)],
    )
    def test_age_changes_on_the_birthday(self, today: date, expected: int) -> None:
        assert calculate_age(date(1972, 3, 14), today) == expected

    def test_leap_day_birthday(self) -> None:
        assert calculate_age(date(2000, 2, 29), date(2025, 2, 28)) == 24
        assert calculate_age(date(2000, 2, 29), date(2025, 3, 1)) == 25


class TestEdges:
    def test_a_birth_date_one_day_ahead_of_utc_is_age_zero(self, client: TestClient) -> None:
        tomorrow = (date.today() + timedelta(days=1)).isoformat()

        response = client.post(
            "/patients", json=patient_payload(date_of_birth=tomorrow, last_visit=None)
        )

        assert response.status_code == 201
        assert response.json()["age"] == 0

    @pytest.mark.parametrize("page", ["99999999999999999999", "9223372036854775807"])
    def test_a_page_number_past_the_limit_is_a_validation_error(
        self, client: TestClient, page: str
    ) -> None:
        response = client.get("/patients", params={"page": page, "page_size": 100})

        assert response.status_code == 422
        assert response.json()["details"][0]["field"] == "page"

    def test_a_trailing_slash_is_not_found_and_never_a_redirect(self, client: TestClient) -> None:
        # A redirect would name this server's own host, which a proxy hides.
        response = client.get("/patients/", follow_redirects=False)

        assert response.status_code == 404
        assert response.json()["code"] == "NOT_FOUND"

    def test_an_update_that_loses_a_race_with_a_delete_is_not_found(
        self, client: TestClient, make_patient: Any, patient_deleted_mid_request: None
    ) -> None:
        patient = make_patient()

        response = client.put(f"/patients/{patient['id']}", json=patient_payload(city="Nashville"))

        assert response.status_code == 404
        assert response.json()["code"] == "PATIENT_NOT_FOUND"
