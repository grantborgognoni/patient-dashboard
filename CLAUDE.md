# Patient Dashboard: rules for coding agents

This file is for an AI coding agent working in this repo. A person can read it too. The README explains what the project is and why each choice was made. Read the README's decisions section before you change the architecture.

## Commands

| Task | Command |
|---|---|
| Run every check CI runs | `make check` |
| Run the stack with hot reload | `make dev` |
| Backend tests only | `make test-backend` |
| Frontend tests only | `make test-frontend` |
| Regenerate the API contract and types | `make api-types` |
| Format everything | `make format` |

Run `make check` before you say a change is done. Report the output if it fails.

## Where things go

- `backend/app/<feature>/` holds `models.py`, `schemas.py`, `repository.py` and `router.py` for one feature.
- `backend/app/core/` holds what every feature shares: config, session, errors, logging, pagination.
- `frontend/src/features/<feature>/` holds that feature's queries, schemas and components.
- `frontend/src/routes/` holds one thin file per URL. A route reads the URL and renders a page from `features/`.
- `frontend/src/components/ui/` is shadcn/ui code. Add components with the shadcn CLI. Don't edit or lint them by hand.

## Rules

Each rule has its reason. If a rule blocks a good change, say so. Don't work around it.

### The API contract

1. After any change to a route or a Pydantic schema, run `make api-types` and commit the result. CI fails when `openapi.json` or `schema.ts` is stale.
2. Never write a TypeScript type for an API shape by hand. Import it from `@/api/schema`. Enum values come from there too (`patientStatusValues`).
3. Every error response uses the envelope in `backend/app/core/errors.py`. Add a new `ErrorCode` for a failure a client needs to tell apart.

### Backend

4. SQL lives in `repository.py`. A router calls the repository and holds no SQL.
5. Every schema change is an Alembic migration. Write it by hand and include a `downgrade`.
6. A request schema has `extra="forbid"`. The `PUT` schema has no defaults, so an omitted field is rejected and never erased.
7. Never log a request body, a response body or a query string. They carry patient data. Log IDs, routes and durations.
8. Never return an exception's message to the client. The catch-all handler logs it and returns a generic `500`.
9. Never add a patient identifier to the language model prompt. `NarrativeContext` lists everything the model can receive.
10. Tests run against Postgres. Don't add SQLite, and don't mock the database.

### Frontend

11. Call the backend only through `api` and `unwrap` in `src/api/client.ts`. The linter bans `fetch` elsewhere.
12. Server data lives in TanStack Query. List state lives in the URL. Don't add a client state store for either.
13. Render three separate states for every query: pending, error and empty. Never write `data ?? []`.
14. A mutation invalidates every query its change affects. Keys are in `patientKeys`.
15. Colors come from the tokens in `src/index.css` (`bg-primary`, `text-critical`). No raw palette classes such as `bg-red-500`.
16. Interactive elements come from `components/ui`. Each one has a visible focus state and an accessible name.
17. Dates of birth are calendar dates. Format them with `formatDate`, which doesn't shift them across time zones.

### Tests

18. A backend change needs a test that calls the endpoint and checks the status, the body and the error envelope.
19. A frontend change to the list or the form needs a test through `renderApp`, with the network stubbed by `mockApi`.
20. Test behavior a person can observe. Don't assert on implementation details or class names.

## Writing

Interface text says what happened and what to do next. An error doesn't apologize and isn't vague. A button names its action, and the confirmation uses the same word.
