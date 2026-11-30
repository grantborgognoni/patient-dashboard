# Patient Dashboard: rules for coding agents

This file is for an AI coding agent working in this repo. A person can read it too. The README says what the project is. `docs/decisions.md` says why each choice was made: read it before you change the architecture. `docs/requirements.md` is the brief as a checklist: keep it true.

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
- `frontend/src/components/ui/` is shadcn/ui code. Add a component with the shadcn CLI. Edit one only to change a design token, such as a control height.

## Workflows

Use the skill that matches the work:

| Work | Skill |
|---|---|
| Any feature, fix or refactor | `develop` |
| A field on the patient record | `add-field` |
| The summary prompt or what the model receives | `change-summary-prompt` |
| A finished change, before it is committed | `review` |

## Rules

Each rule has its reason. If a rule blocks a good change, say so. Don't work around it.

### The API contract

1. After any change to a route or a Pydantic schema, run `make api-types` and commit the result. CI fails when `openapi.json` or `schema.ts` is stale.
2. Never write a TypeScript type for an API shape by hand. Import it from `@/api/schema`. Enum values come from there too (`patientStatusValues`).
3. Every error response uses the envelope in `backend/app/core/errors.py`. Add an `ErrorCode` for a failure a client needs to tell apart.

### Backend

4. A feature's SQL lives in its `repository.py`. A router calls the repository and holds no SQL.
5. Every schema change is an Alembic migration, written by hand, with a `downgrade`.
6. A request schema extends `RequestModel`. The `PUT` schema has no defaults, so an omitted field is rejected and never erased.
7. Never log a request body, a response body or a query string. They carry patient data. Log IDs, routes and durations.
8. Never return an exception's message to the client. The middleware logs it and returns a generic `500`.
9. Never add a field that identifies a person to `NarrativeContext`. It lists everything the language model can receive.

### Frontend

10. Call the backend only through `api` and `unwrap` in `src/api/client.ts`. The linter bans a bare `fetch` elsewhere.
11. Render three separate states for every query: pending, error and empty. Never write `data ?? []`.
12. A mutation invalidates every query its change affects, and no more. Keys are in `patientKeys`.
13. Colors come from the tokens in `src/index.css` (`bg-primary`, `text-critical`). No raw palette classes such as `bg-red-500`.
14. Buttons and inputs come from `components/ui`. A select is an `OptionSelect`. A link styled as a button uses `buttonLinkClass`. Every control has a visible focus state and an accessible name.
15. Dates of birth are calendar dates. Format them with `formatDate`, which doesn't shift them across time zones.

### Tests

16. A backend change needs a test that calls the endpoint and checks the status, the body and the error envelope.
17. A frontend change to a page needs a test through `renderApp`, with the network stubbed by `mockApi`.

## Traps

These are specific to this codebase. Each one has cost time already or will.

- **A new migration needs a backend restart under `make dev`.** `start.sh` runs Alembic only when the container starts.
- **Name a constraint in a migration with `op.f("ck_patients_...")`.** Without `op.f`, the naming convention adds the prefix a second time. `test_migration.py` catches it.
- **A status or blood type lives in four places:** the `StrEnum`, the migration's `CHECK` list, `_STATUS_RANK` in the repository, and `STATUS_WEIGHTS` in the seed. Pydantic accepts a value the `CHECK` rejects, and the client gets a `500`.
- **`search_text` is a generated column declared in both the model and a migration.** It is `NOT NULL`, so wrap any nullable input in `coalesce`, or every insert fails.
- **The tests drop and recreate the database named by `TEST_DATABASE_URL`.** Never point it at a database you want to keep.
- **`patientKeys.summary(id)` nests under `patientKeys.detail(id)`.** Invalidating the detail key refetches the summary, which can be a model call.
- **A new feature needs two registrations:** its router in `create_app` (`backend/app/main.py`) and its model in `backend/app/models.py`.
- **`buttonVariants()` alone returns conflicting classes.** Use `Button` or `buttonLinkClass`, which merge them.
- **Both the table and the phone cards render in tests.** jsdom applies no CSS, so scope a query to the table.
