# Patient Dashboard: rules for coding agents

This file is for an AI coding agent working in this repo. The README says what the project is. `docs/decisions.md` says why each choice was made: read it before you change the architecture. `docs/requirements.md` is the brief as a checklist: keep it true, and update both docs in the commit that changes a decision or a requirement.

## Commands

| Task | Command |
|---|---|
| Run the checks from CI's backend and frontend jobs | `make check` |
| Run the stack with hot reload | `make dev` |
| Backend tests only | `make test-backend` |
| Frontend tests only | `make test-frontend` |
| Regenerate the API contract and types | `make api-types` |
| Format everything | `make format` |
| Find one request in the logs | `docker compose logs backend \| grep <request_id>` |
| Run the summary eval, free template path | `make eval-template` |
| Run the summary eval on the model (needs a key, about $0.50) | `make eval` |

Run `make check` before you say a change is done. Report the output if it fails. CI also starts the Docker stack and smoke-tests it, which `make check` does not.

## Where things go

- `backend/app/<feature>/` holds `models.py`, `schemas.py`, `repository.py` and `router.py` for one feature.
- `backend/app/core/` holds what every feature shares: config, the database session (`db.py`), errors, logging, the request middleware, pagination and the base request schema.
- `backend/evals/` holds the summary eval: cases, code checks, the model judge and the last baseline.
- `frontend/src/features/<feature>/` holds that feature's queries, schemas and components.
- `frontend/src/routes/` holds one thin file per URL. A route reads the URL and renders a page from `features/`.
- `frontend/src/shell/` holds the frame around every page: sidebar, breadcrumb header, and the error fallback.
- `frontend/src/api`, `components`, `hooks` and `lib` are shared. They import nothing from `features`, `shell` or `routes`. A feature imports nothing from `shell` or `routes`. The linter enforces both.
- `frontend/src/components/ui/` is shadcn/ui code. Add a component with the shadcn CLI. Edit one only to change a design token, such as a control height.

Already built: `PatientDep` (load a patient or 404), `Page[T]`, `parse_id`, `PatientGate`, `QueryError`.

## Workflows

Before a commit, run the `review` skill.

## Rules

Each rule has its reason. If a rule blocks a good change, say so. Don't work around it.

### The API contract

1. After any change to a route or a Pydantic schema, run `make api-types` and commit the result. CI fails when `openapi.json` or `schema.ts` is stale.
2. Never write a TypeScript type for an API shape by hand. Import it from `@/api/schema`. Enum values come from there too (`patientStatusValues`).
3. Every error response uses the envelope in `backend/app/core/errors.py`. Add an `ErrorCode` for a failure a client needs to tell apart.

### Backend

4. A feature's SQL lives in its `repository.py`. A router holds no SQL. Add a `service.py` only when a feature has logic beyond a query, as `summary` does.
5. Every schema change is an Alembic migration, written by hand, with a `downgrade`.
6. A request schema extends `RequestModel`. The `PUT` schema has no defaults, so an omitted field is rejected and never erased.
7. Never log a request body, a response body or a query string. They carry patient data. Log IDs, routes and durations.
8. Never return an exception's message to the client. The middleware logs it and returns a generic `500`.
9. A write flushes, reloads the row, then commits. The flush locks the row, so a concurrent delete can't land between the write and the reload. A write that loses that race raises `NotFoundError`.
10. Never add a field that identifies a person to `NarrativeContext`. It lists everything the language model can receive, and `test_the_model_receives_no_identifier_fields` checks the prompt against the fixture's identifiers.
11. A change to the summary prompt, the model or `NarrativeContext` reruns the eval. `make eval-template` is free. `make eval` calls the model and costs about $0.50, so ask first. Compare the result with `backend/evals/BASELINE.md`, add a case that would fail without the change, and update the baseline in the same commit.

### Frontend

12. Call the backend only through `api` and `unwrap` in `src/api/client.ts`. The linter bans a bare `fetch` elsewhere.
13. Render three separate states for every query: pending, error and empty. Never write `data ?? []`.
14. A mutation invalidates every query its change affects, and no more. Keys are in `patientKeys`.
15. Colors come from the tokens in `src/index.css` (`bg-primary`, `text-critical`). No raw palette classes such as `bg-red-500`.
16. Buttons and inputs come from `components/ui`. A select is an `OptionSelect`. A link styled as a button uses `buttonLinkClass`. Every control has a visible focus state and an accessible name.
17. Dates of birth are calendar dates. Format them with `formatDate`, which doesn't shift them across time zones.

### Tests

18. A backend change needs a test that calls the endpoint and checks the status, the body and the error envelope.
19. A frontend change to a page needs a test through `renderApp`, with the network stubbed by `mockApi`.
20. For a bug, the failing test is the reproduction. Write it first, and keep it after the fix.

## Traps

These are specific to this codebase. Each one has cost time already or will.

- **A new migration needs a backend restart under `make dev`.** `start.sh` runs Alembic only when the container starts.
- **Name a constraint in a migration with `op.f("ck_patients_...")`.** Without `op.f`, the naming convention adds the prefix a second time. `test_migration.py` catches it.
- **A status lives in four places, and a blood type in three.** Both live in the `StrEnum` and the migration's `CHECK` list. A status also lives in `_STATUS_RANK` in the repository and `STATUS_WEIGHTS` in `backend/app/seed/__main__.py`. A blood type also lives in `BLOOD_TYPE_WEIGHTS` in `backend/app/seed/data.py`. Pydantic accepts a value the `CHECK` rejects, and the client gets a `500`.
- **`search_text` is a generated column declared in both the model and a migration.** It is `NOT NULL`, so wrap any nullable input in `coalesce`, or every insert fails.
- **The tests drop and recreate the database named by `TEST_DATABASE_URL`.** Never point it at a database you want to keep.
- **`patientKeys.summary(id)` nests under `patientKeys.detail(id)`.** Invalidating the detail key refetches the summary, which can be a model call.
- **A new feature needs two registrations:** its router in `create_app` (`backend/app/main.py`) and its model in `backend/app/models.py`.
- **`buttonVariants()` alone returns conflicting classes.** Use `Button` or `buttonLinkClass`, which merge them.
- **Note text never goes in browser storage.** It is patient data, and a draft kept there once followed the user to another patient's page.
- **Both the table and the phone cards render in tests.** jsdom applies no CSS, so scope a query to the table.
