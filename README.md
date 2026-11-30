# Patient Dashboard

A patient management dashboard for a medical practice. Staff search and sort the patient list, open a patient's record, keep clinical notes, and read a generated summary.

The stack is React and TypeScript on Vite, FastAPI, and PostgreSQL. One command starts all of it.

![The patient detail page, with the identity band, summary and notes](docs/screenshots/patient-detail.jpg)

| Dashboard | Patient list |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.jpg) | ![Patient list](docs/screenshots/patient-list.jpg) |

## Run it

You need Docker.

```sh
cp .env.example .env
docker compose up --build
```

| What | Where |
|---|---|
| App | http://localhost:3000 |
| API | http://localhost:8000 |
| Interactive API docs | http://localhost:8000/docs |

The first start runs the database migration and seeds 150 synthetic patients with about 600 notes. To start again from an empty database, run `docker compose down --volumes`.

If a port is taken, change `WEB_PORT`, `API_PORT` or `DB_PORT` in `.env`.

## Develop

`make help` lists every command. The ones you need most:

| Command | What it does |
|---|---|
| `make dev` | Starts the stack with hot reload for the backend and the frontend. |
| `make check` | Runs every check CI runs: format, lint, types, tests and build. |
| `make test` | Runs the API tests against Postgres and the component tests. |
| `make api-types` | Regenerates `openapi.json` and the frontend's API types from the backend. |
| `make hooks` | Installs a pre-commit hook that runs format and lint checks. |

To run checks on your machine, install [uv](https://docs.astral.sh/uv/) and Node 24, then run `make install`. uv downloads the right Python version and manages the virtualenv, so you don't create or activate one.

## Project layout

```
backend/
  app/
    core/        Config, database session, error handling, logging, pagination
    patients/    Model, schemas, queries and routes for patients
    notes/       The same four files for clinical notes
    summary/     Summary endpoint: template writer, optional LLM writer
    seed/        Synthetic data, loaded once into an empty database
  alembic/       Migrations
  tests/         API tests that run against a real Postgres
frontend/
  src/
    api/         Generated API types and the one fetch client
    routes/      One thin file per URL. Reads the URL, renders a page
    features/    Patients, notes, summary, dashboard: queries and components
    components/  App shell, shared states, and shadcn/ui primitives in ui/
openapi.json     The API contract. Generated from the backend, read by the frontend
```

Both sides are organized by feature, not by layer. A change to patients touches one folder on each side.

## API

| Method | Path | Result |
|---|---|---|
| `GET` | `/health` | `{"status": "ok"}`. `/health/ready` also checks the database. |
| `GET` | `/patients` | A page of patients. Parameters: `page`, `page_size`, `q`, `status`, `sort`, `order`. |
| `GET` | `/patients/stats` | Counts by status, for the dashboard. |
| `POST` | `/patients` | Creates a patient. `201` with a `Location` header. |
| `GET` | `/patients/{id}` | One patient. |
| `PUT` | `/patients/{id}` | Replaces a patient. Every field is required. |
| `DELETE` | `/patients/{id}` | Deletes a patient and their notes. `204`. |
| `GET` | `/patients/{id}/notes` | The patient's notes, newest first. |
| `POST` | `/patients/{id}/notes` | Adds a note. Body: `content` and an optional `timestamp`. |
| `DELETE` | `/patients/{id}/notes/{note_id}` | Deletes a note. `204`. |
| `GET` | `/patients/{id}/summary` | A readable summary built from the profile and the notes. |

Every error has one shape, so a client handles failures in one place:

```json
{
  "error": "The request has invalid fields.",
  "code": "VALIDATION_ERROR",
  "request_id": "3691e0e76a094737acba1ae7c41ab5c8",
  "details": [{ "field": "email", "message": "Enter a valid email address." }]
}
```

Clients branch on `code`. The `request_id` is also in the `X-Request-ID` header and on every log line for that request.

## Decisions

Each row gives the choice, the reason, and what was rejected.

### Across the stack

| Decision | Reason | Rejected |
|---|---|---|
| The backend's OpenAPI spec is the single contract. The frontend's types are generated from it, and CI fails when either side drifts. | An API change breaks the frontend build, not production. Nothing about the API is written twice by hand. | Hand-written TypeScript interfaces, which drift silently. |
| Validation has three layers: Pydantic at the API, constraints in Postgres, and zod in the form. | Pydantic is the authority. Postgres guards against any writer that skips the API. zod only gives faster feedback. | Client-only validation, or trusting the API layer alone. |
| The browser calls `/api` on its own origin. Vite proxies it in development and nginx in production. | No CORS configuration and no API URL baked into the build. The same image runs anywhere. | A `VITE_API_URL` setting plus CORS. |
| The code is organized by feature on both sides. | The brief says the app grows to more user types and workflows. Features can be added and removed as folders. | Folders by layer (`models/`, `schemas/`, `routers/`), which spread one change across the tree. |

### Backend

| Decision | Reason | Rejected |
|---|---|---|
| SQLAlchemy 2 with separate Pydantic schemas. | The table shape and the API shape change for different reasons. The list endpoint returns a slimmer shape than the detail endpoint. | SQLModel, which merges the two and couples the API to the table. |
| Async SQLAlchemy with psycopg 3. | Requests are I/O bound, and the summary can wait on a language model. One driver serves the async app and the sync migrations. | Sync endpoints, which are simpler but hold a thread during a slow model call. |
| Alembic migrations, written by hand, run by the container before the app starts. | The migration creates an extension, a sequence and a generated column, which autogenerate misses. The tests build their schema from it. | `create_all()` at startup. In production, migrations run as a release step, not on every replica. |
| UUID primary keys, plus a readable record number (`MRN-100001`) from a Postgres sequence. | A patient URL can't be guessed or counted. Staff still get a short number to read aloud and search. | Serial integer IDs in URLs. |
| Status and blood type are text with a `CHECK` constraint. | Adding a value is an ordinary migration. | Native Postgres enums, which need `ALTER TYPE` and can't drop a value. |
| Search uses one generated column (`search_text`) with a trigram index. | Search is one indexed predicate across name, record number and email, in any word order. | `ILIKE` across four columns joined by `OR`, which can't use one index. |
| Offset pagination with a total count and a stable sort. | The UI needs page numbers and sorting by any column. The unique tiebreaker stops a row appearing on two pages. | Keyset pagination. It is the right move for very large tables, and it removes page numbers. |
| `PUT` requires every field. An omitted field is a `422`. | `PUT` replaces the record. A client that forgets `allergies` must not erase them. | Defaults on the update schema, which turn a missing field into a silent wipe. |
| The summary's facts are rendered by code. Only the narrative paragraph can come from a language model. | Name, age, blood type and allergies must be exact, so a model never writes them. The response says which writer produced the narrative. | Asking a model for the whole summary. |
| The model is optional and off by default. Without `ANTHROPIC_API_KEY`, a template writes the narrative. If the model fails, the template is the fallback. | `docker compose up` works with no key. The endpoint never fails because a vendor did. | Requiring a key to run the project. |
| The model receives the notes, age, conditions and allergies. It never receives the name, birth date, record number or contact details. | Send the minimum the task needs. A test asserts that no identifier reaches the prompt. | Sending the whole patient record. |
| Request logs are structured JSON with a request ID. They leave out the query string and all bodies. | A search puts a patient's name in the query string. That must not reach the logs. | Uvicorn's access log, which records the full URL. |
| The seed runs in the container's start script and does nothing when patients exist. | It is safe on every start and with several workers. A fixed random seed gives the same data each time. | Seeding in FastAPI's startup hook, which runs once per worker. |
| Tests run against a real Postgres, never SQLite. | The schema uses arrays, a generated column and a trigram index. A different engine would prove nothing about them. | An in-memory SQLite database. |

### Frontend

| Decision | Reason | Rejected |
|---|---|---|
| TanStack Query holds server state. The URL holds list state. There is no client state store. | Every piece of state here is either on the server or in the address bar. A filtered list is a link you can share, and the back button works. | Redux or Zustand, which would copy server data into a second cache. |
| TanStack Router. | The list state lives in the URL, and this router validates and types search parameters with a schema. A malformed link falls back to defaults. It also splits each route into its own chunk. | React Router, where search parameters are untyped strings. |
| Search is debounced by 300 ms, cancels the in-flight request, and keeps the previous rows on screen. | Typing stays instant, a slow response can't overwrite a newer one, and the list never blanks. This is the "non-blocking search" requirement. | Filtering in the browser, which needs every patient loaded. |
| Pagination is done by the server, 20 rows a page, with no list virtualization. | The page never holds more than 20 rows, so there is nothing to virtualize. It works the same at 150 patients or 150,000. | Loading everything and virtualizing the rows. |
| shadcn/ui on Base UI, with Tailwind. | The components are accessible and their source lives in this repo, so they can be restyled without fighting a library. | MUI or Ant Design, which bring their own look and a heavier bundle. |
| react-hook-form with zod. Server validation errors are set on the field that caused them. | The person sees the server's answer next to the input, not in a generic alert. A network failure keeps what they typed. | Showing only a toast on a failed save. |
| One fetch client, and one `ApiError` type with a `code`. A lint rule bans `fetch` everywhere else. | Every request gets the same handling for errors, offline and cancellation. Callers branch on a code, not on message text. | Calling `fetch` from components. |
| Loading, failed and empty are three separate states on every list. | "The list didn't load" and "there are no patients" are different facts, and only one of them should offer **Try again**. | `data ?? []`, which shows a failed load as an empty list. |
| TypeScript 5.9, not 7. | The OpenAPI type generator depends on the TypeScript 5 compiler API. | TypeScript 7, the Vite template's default. |

### Product

| Decision | Reason |
|---|---|
| The patient page opens with an identity band: name, record number, age, birth date, blood type, and allergies in the alert color. | It works like a hospital wristband. Allergies stay in view above every section. |
| The dashboard leads with critical patients, not totals. | Staff open the app to learn who needs attention first. |
| Status is always a word, never a color alone. | It reads without color vision. The chart colors pass a color-vision-deficiency check in both themes. |
| The typeface is Atkinson Hyperlegible. | It is drawn so that `0` and `O`, and `1` and `l`, differ. Staff read record numbers and dates all day. |

## Brief coverage

Parts 1 to 5 are complete. The brief asks for one or two stretch goals. Here is what was chosen and why.

| Stretch goal | Status | Note |
|---|---|---|
| Sorting and filtering on the list endpoint | Done | Part 2 needs it anyway. |
| Request logging middleware | Done | With request IDs, and with patient data kept out of the logs. |
| Alembic migrations | Done | Part 1 asks for a reproducible schema. |
| Unit tests for API endpoints | Done | 79 tests, run against Postgres. |
| Component tests for critical UI | Done | 23 tests of the list and the form, through the real router and API client. |
| CI configuration | Done | Backend, frontend, and a job that starts the Docker stack and smoke-tests it. |
| Hot reload in Docker | Done | `make dev`. |
| Code splitting | Done | One chunk per route, from the router plugin. |
| Patient status chart, light and dark themes | Done | Both small, on the dashboard and in the header. |
| List virtualization | Skipped | Server pagination makes it unnecessary. See the decisions table. |
| End-to-end tests | Skipped | The CI smoke test covers the wiring. A Playwright run of the add-patient journey is the next test to add. |

## Limits and next steps

This is a take-home, so some production concerns are named here and not built:

- **Authentication, roles and an audit trail.** Real patient data needs all three before anything else. Every read and write would record who did it.
- **Soft delete.** `DELETE` removes the row, as the brief asks. A clinical record is normally retired, not erased.
- **Concurrent edits.** Two people editing one patient: the last save wins. An `ETag` with `If-Match` on `PUT` would reject the stale one.
- **Summary caching.** The summary is rebuilt on each request. With a model in use, cache it by a hash of the notes.
- **A BAA before real data reaches a model.** The seed data is synthetic. Real notes can't go to a vendor without one.
- **Coded vocabularies.** Conditions and allergies are free text. Real systems use ICD-10, SNOMED and RxNorm codes.
- **A content security policy.** The nginx config sets basic security headers and no CSP yet.

## How this was built

Built with Claude Code as a pair programmer. `CLAUDE.md` and `.claude/skills/` hold the rules it works under in this repo, including a review checklist.
