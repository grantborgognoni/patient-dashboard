---
name: add-field
description: Add a field to the patient record end to end, from the database to the form. Use when asked to add a patient field.
---

# Add a patient field end to end

A field crosses the database, the API, the contract and the interface. Follow the order below. The example adds an optional `preferred_language`.

## Decide before you start

- **Does it identify a person?** Then it must stay out of logs and out of the model prompt. See the `change-summary-prompt` skill.
- **Free text or a fixed set?** A fixed set is a `StrEnum` plus a `CHECK` constraint, and its values reach the frontend through `schema.ts`.
- **Does an existing row need a value?** If the column is required, the migration adds it as nullable, backfills it, then sets `NOT NULL`.

## Steps

1. **Model.** Add the column in `backend/app/patients/models.py`. Choose nullable or a server default on purpose.
2. **Migration.** Copy the header of the latest file in `backend/alembic/versions/`. Set `revision` and `down_revision`. Write `upgrade` and `downgrade` by hand. Name any constraint with `op.f("ck_patients_...")`.
3. **Schemas.** In `backend/app/patients/schemas.py`:
   - Use an existing type alias, such as `ShortLine`, so the length limit matches the column. A bare `str | None` longer than the column is a `500`.
   - Add the field to `PatientUpdate` with no default. `PUT` must require it.
   - Add it to `PatientCreate` with its default.
   - Add it to `PatientRead`. Add it to `PatientListItem` only if the list shows it.
4. **Search and sort, if needed.** To make it searchable, change the `search_text` expression in a migration and in the model's `Computed(...)`, with `coalesce` around a nullable value. To make it sortable, add it to `PatientSort` and handle it in `_ordering`, which otherwise falls through to `created_at`.
5. **Summary, if it is a key clinical fact.** Add it to `build_overview` in `backend/app/summary/narrative.py`. Its tests compare exact strings.
6. **Backend tests.** Add the field to `patient_payload` in `backend/tests/conftest.py`, and add a case for each validation rule in `test_patients.py`. Run `make test-backend`. Under `make dev`, restart the backend container so the migration runs.
7. **Contract.** Run `make api-types`. The type checker now fails in `toPayload` and in `src/test/fixtures.ts`. It does not fail where the field is merely not shown, so the next two steps are on you.
8. **Form.** In `frontend/src/features/patients/form-schema.ts`, add the field to the zod schema, `emptyPatientForm`, `toFormValues` and `toPayload`. Add the input in `patient-form.tsx`.
9. **Display.** Show the field on the patient page.
10. **Frontend tests.** Update `src/test/fixtures.ts`, and the payload assertions in `patient-form.test.tsx`, including the count of fields sent on `PUT`.
11. **Seed.** Give the seed realistic values in `backend/app/seed/`. A new random draw reshuffles every seeded patient, so run `make reset` afterward.
12. **Checklist.** If the field is part of the brief, update `docs/requirements.md`.

Finish with `make check`, then the `review` skill.
