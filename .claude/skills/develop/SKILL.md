---
name: develop
description: The development workflow for this repo. Test first, reuse before writing, comment only the why, then check and review. Use when implementing a feature, a fix or a refactor.
---

# Develop a change

Follow these steps in order. `CLAUDE.md` has the rules. This skill is the order of work.

## 1. Say what changes

Write one sentence that states the behavior change, and name the test that proves it. If you can't name the test, you don't understand the change yet. Read the feature's folder before you write anything.

## 2. Write the failing test first

| Change | Where the test goes | How |
|---|---|---|
| An endpoint, a validation rule, a query | `backend/tests/test_<feature>.py` | Call the endpoint through the `client` fixture. Assert the status, the body and the error envelope. |
| The list, the form, a page | Next to the component, `*.test.tsx` | Render the real route with `renderApp`. Stub the network with `mockApi`. |
| A pure function | Next to the file, `*.test.ts` | Call it directly. |

Run the test and watch it fail. Check that it fails for the reason you expect: a test that fails on an import error proves nothing.

For a bug, the failing test is the reproduction. Keep it after the fix.

Skip the test-first step only for a change with no behavior: a style-only edit, a generated file, or a comment. A migration is tested by the suite, which builds its schema from the migrations.

## 3. Make it pass with the smallest change

Write only what the test needs. Don't add an option, a parameter or a branch that no test exercises.

## 4. Reuse before you write

Look for the piece before you build it. These exist:

| Need | Use |
|---|---|
| An expected failure with a status code | `AppError`, `NotFoundError` and `ErrorCode` in `backend/app/core/errors.py` |
| A paginated response | `Page[T]` in `backend/app/core/pagination.py` |
| "Load this patient or return 404" | `PatientDep` in `backend/app/patients/router.py` |
| A database session in a route | `SessionDep` in `backend/app/core/db.py` |
| A request to the backend | `api` and `unwrap` in `frontend/src/api/client.ts` |
| A query key | `patientKeys` in `frontend/src/features/patients/queries.ts` |
| A failed-load state with a retry | `QueryError` in `frontend/src/components/query-error.tsx` |
| A status label or a patient avatar | `StatusBadge`, `PatientAvatar` |
| A select, or a link that looks like a button | `OptionSelect`, `buttonLinkClass` |
| "Load this patient, or show not found or an error" on a page | `PatientGate` in `frontend/src/features/patients/components/patient-gate.tsx` |
| A copy-to-clipboard control, a browser tab title | `CopyButton`, `useDocumentTitle` |
| A request body or query model | `RequestModel` in `backend/app/core/schemas.py` |
| An ID from a URL | `parse_id` in `backend/app/core/schemas.py` |
| A date, a name, a count | `frontend/src/lib/format.ts` |
| A keyboard shortcut | `useHotkey` in `frontend/src/hooks/use-hotkey.ts` |
| Test data and a stubbed network | `frontend/src/test/fixtures.ts`, `mockApi`, `renderApp` |

Extract a shared helper when the same logic appears a third time, not before. Two similar blocks are cheaper than the wrong abstraction.

## 5. Refactor with the tests green

Now improve names and structure. Run the tests after each step. Delete code the change made unused.

## 6. Comments

A comment earns its place when it records something the code can't say:

- **Keep:** the reason for a decision, a trap the next person would fall into, a constraint from outside the code.
- **Delete:** a comment that restates the line below it, a section banner, commented-out code, a note about what the code used to do.

If a comment explains what the code does, rename things until the comment is unnecessary.

## 7. Finish

1. If a route or a schema changed, run `make api-types`.
2. Run `make check`. Fix what it reports. Don't skip or weaken a check.
3. Run the `review` skill on the diff.
4. If the change alters a decision, update `docs/decisions.md` in the same commit. If it completes or changes a requirement, update `docs/requirements.md`.
5. Write the commit subject as an imperative sentence. Use the body for the reason, not for a list of files.
