---
name: add-field
description: Add a field to the patient record end to end, from the database to the form. Use when asked to add, rename or remove a patient field, or as the model for adding a field to any other resource.
---

# Add a patient field end to end

A field crosses seven places. Follow the order below. Each step makes the next one fail loudly if you skip it, which is the point of the generated contract.

The example adds an optional `preferred_language`.

## Steps

1. **Model.** Add the column in `backend/app/patients/models.py`. Choose nullable or a server default on purpose.
2. **Migration.** Create `backend/alembic/versions/<date>_<number>_<slug>.py` by hand, with `upgrade` and `downgrade`. Add a `CHECK` constraint if the value has a fixed set.
3. **Schemas.** In `backend/app/patients/schemas.py`:
   - Add the field to `PatientUpdate` with no default. `PUT` must require it.
   - Add it to `PatientCreate` with its default.
   - Add it to `PatientRead`. Add it to `PatientListItem` only if the list shows it.
4. **Search and sort.** If the field is searchable, add it to the `search_text` generated column in a migration. If it is sortable, add it to `PatientSort` and `_ordering`.
5. **Backend tests.** In `backend/tests/test_patients.py`, add the field to `patient_payload`, and add a case for each validation rule. Run `make test-backend`.
6. **Contract.** Run `make api-types`. The frontend build now fails wherever the new field is missing. That list of errors is your to-do list.
7. **Form.** In `frontend/src/features/patients/form-schema.ts`, add the field to the zod schema, `emptyPatientForm`, `toFormValues` and `toPayload`. Add the input in `patient-form.tsx`.
8. **Display.** Show the field on the detail page. Add it to the summary's `build_overview` only if it is a key clinical fact.
9. **Frontend tests.** Update `src/test/fixtures.ts` and the payload assertion in `patient-form.test.tsx`.
10. **Seed.** Give the seed data realistic values in `backend/app/seed/`.

Finish with `make check`.

## Decide before you start

- **Is it patient data that identifies a person?** Then it must stay out of logs and out of the model prompt. Check `NarrativeContext`.
- **Free text or a fixed set?** A fixed set is a `StrEnum` plus a `CHECK` constraint, and its values reach the frontend through `schema.ts`.
- **Does an existing row need a value?** If the column is required, the migration must backfill before it adds `NOT NULL`.
