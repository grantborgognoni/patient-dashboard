# Patient Dashboard

A patient management dashboard for a medical practice. Staff search and sort the patient list, open a patient's record, keep clinical notes, and read a generated summary.

React and TypeScript on Vite, FastAPI, and PostgreSQL. One command starts all of it.

![The patient page, with the identity band, summary and notes](docs/screenshots/patient-detail.jpg)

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

The first start runs the database migration and seeds 150 synthetic patients with about 600 notes. To start again from an empty database, run `docker compose down --volumes`. If a port is taken, change `WEB_PORT`, `API_PORT` or `DB_PORT` in `.env`.

## What to look at first

Five decisions shape the rest. Each has the file where you can see it.

1. **One API contract, generated.** FastAPI's OpenAPI spec produces the frontend's types, and CI fails when either side drifts. See `openapi.json` and `frontend/src/api/schema.ts`.
2. **`PUT` can't erase data by omission.** Every field is required on update, so a client that forgets `allergies` gets a `422`. See `backend/app/patients/schemas.py`.
3. **Code writes the facts, a model writes only the narrative.** The summary's name, age, blood type and allergies come straight from the database. A language model is optional, receives no identifier fields, and falls back to a template. An eval with 16 synthetic charts guards it. See `backend/app/summary/` and `backend/evals/`.
4. **Patient data stays out of the logs.** Request logs leave out query strings and bodies, and database errors hide their values. See `backend/app/core/middleware.py` and `backend/tests/test_requests.py`.
5. **List state lives in the URL.** Search, filters, sort and page are validated URL parameters, so a view is a link and Back works. Search is debounced and cancels stale requests. See `search.ts`, `queries.ts` and `components/patient-list-toolbar.tsx` in `frontend/src/features/patients/`.

All decisions, with reasons and rejected options: [docs/decisions.md](docs/decisions.md).

## Architecture

```mermaid
flowchart LR
    browser["Browser<br/>React app"]

    subgraph compose["docker compose"]
        web["frontend<br/>nginx: static files and /api proxy"]
        api["backend<br/>FastAPI"]
        db[("db<br/>PostgreSQL")]
    end

    model["Language model API<br/>optional"]

    browser -->|"pages and /api/*"| web
    web -->|"/api stripped"| api
    api -->|"async SQLAlchemy"| db
    api -.->|"notes only, no identifier fields"| model
```

The API contract flows one way, and CI checks each arrow:

```mermaid
flowchart LR
    schemas["Pydantic schemas<br/>backend/app/*/schemas.py"] -->|"make api-types"| spec["openapi.json"]
    spec -->|"openapi-typescript"| types["src/api/schema.ts"]
    types --> client["Typed client<br/>src/api/client.ts"]
    client --> ui["Queries, forms, pages"]
```

Both sides are organized by feature (`patients`, `notes`, `summary`), not by layer, so a change touches one folder on each side.

## Where things are

| To see | Open |
|---|---|
| The schema, with the reason for each column | `backend/app/patients/models.py`, `backend/alembic/versions/` |
| Search, sort and pagination | `backend/app/patients/repository.py` |
| Server-side validation | `backend/app/patients/schemas.py`, `backend/app/notes/schemas.py` |
| The error envelope and status codes | `backend/app/core/errors.py` |
| Request logging | `backend/app/core/middleware.py` |
| The summary: template, model and fallback | `backend/app/summary/` |
| The summary eval: cases, code checks, model judge | `backend/evals/`, results in `backend/evals/BASELINE.md` |
| Seed data | `backend/app/seed/` |
| API tests | `backend/tests/` |
| The one fetch client and error type | `frontend/src/api/client.ts` |
| URL state and the non-blocking search | `frontend/src/features/patients/search.ts`, `queries.ts`, `components/patient-list-toolbar.tsx` |
| Loading, failed and empty states | `frontend/src/features/patients/components/patient-list-page.tsx`, `patient-table.tsx` |
| The form, the unsaved-changes guard and server error mapping | `frontend/src/features/patients/form-schema.ts`, `components/patient-form.tsx` |
| Notes and the summary view | `frontend/src/features/notes/`, `frontend/src/features/summary/` |
| Sidebar, breadcrumb header, command palette and the phone drawer | `frontend/src/components/layout/` |
| Routes, including the 404 | `frontend/src/routes/`, `frontend/src/components/not-found.tsx` |
| Component tests | `frontend/src/**/*.test.tsx`, `frontend/src/test/` |
| Containers and CI | `docker-compose.yml`, `docker-compose.dev.yml`, `.github/workflows/ci.yml` |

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
| `POST` | `/patients/{id}/notes` | Adds a note. Body: `content` (or `text`) and an optional `timestamp`. |
| `DELETE` | `/patients/{id}/notes/{note_id}` | Deletes a note. `204`. |
| `GET` | `/patients/{id}/summary` | The summary as one `summary` string, plus its parts and the facts behind it. |

Every error has one shape. Clients branch on `code`. The `request_id` is also in the `X-Request-ID` header and on every log line for that request.

```json
{
  "error": "The request has invalid fields.",
  "code": "VALIDATION_ERROR",
  "request_id": "3691e0e76a094737acba1ae7c41ab5c8",
  "details": [{ "field": "email", "message": "Enter a valid email address." }]
}
```

## Evaluating the summary

The narrative is the one output a language model writes, so it has an eval. Sixteen synthetic charts cover routine follow-ups, a last note that is urgent, sparse and long charts, a prompt injection typed into a note, a name typed into a note, and clinical shorthand.

Each summary is graded by four code checks and a model judge:

- **Code checks:** every number appears in the notes, the latest note's key fact is mentioned, no forbidden term appears (an unstated diagnosis, injected text, a name), and it is one paragraph of prose.
- **Judge:** a different model answers two questions: is every statement supported by the notes, and does the summary say where things stand now. The judge is itself tested first on five summaries with known answers.

| Writer | Result |
|---|---|
| Model (`claude-opus-5-5`), 3 runs per case | 48 of 48 runs pass all six checks |
| Template, code checks only | 13 of 16 cases pass |

Building the eval improved the template twice before any model call: it now tells the latest note in full, and it no longer cuts a sentence at "Mr.". Details are in [backend/evals/BASELINE.md](backend/evals/BASELINE.md). `make eval-template` is free. `make eval` needs a key and costs about $0.50.

## Scope

Parts 1 to 5 of the brief are complete. [docs/requirements.md](docs/requirements.md) lists every requirement with its status and the file that meets it.

The brief asks for one or two stretch goals. The two chosen on purpose:

- **Advanced backend.** Sort and filter parameters on the list, request logging middleware, and Alembic migrations.
- **Testing and quality.** 104 backend tests that run against Postgres, and 44 component tests that run the real router and API client.

A few others came with the design and cost little: one chunk per route from the router plugin, light and dark themes from the token setup, a status chart on the dashboard, CI, and hot reload in Docker (`make dev`).

Skipped on purpose: list virtualization, because server pagination never puts more than 20 rows on the page, and browser end-to-end tests, where CI's smoke test of the Docker stack covers the wiring for now.

## Develop

`make help` lists every command.

| Command | What it does |
|---|---|
| `make dev` | Starts the stack with hot reload for the backend and the frontend. |
| `make check` | Runs the checks from CI's backend and frontend jobs, including the contract check. |
| `make test` | Runs the API tests against Postgres and the component tests. |
| `make api-types` | Regenerates `openapi.json` and the frontend's API types from the backend. |
| `make hooks` | Installs a pre-commit hook that runs format and lint checks. |

To run the app on your machine without Docker, install [uv](https://docs.astral.sh/uv/), Node 24 and `make`. uv downloads the right Python and manages the virtualenv.

```sh
make install
docker compose up -d db
cd backend && uv run alembic upgrade head && uv run python -m app.seed && uv run uvicorn app.main:app --reload
cd frontend && npm run dev   # in a second terminal, then open http://localhost:5173
```

## Limits and next steps

A take-home names some production concerns without building them:

- **Authentication, roles and an audit trail.** Real patient data needs all three first.
- **Soft delete.** `DELETE` removes the row, as the brief asks. A clinical record is normally retired, not erased.
- **Concurrent edits.** The last save wins. An `ETag` with `If-Match` on `PUT` would reject the stale one.
- **Summary caching, and a vendor agreement before real notes reach a model.** The seed data is synthetic.
- **Coded vocabularies.** Conditions and allergies are free text, not ICD-10 or RxNorm codes.
- **Deployment.** Nothing is deployed, so there is no infrastructure code. On GCP this maps to Cloud Run, Cloud SQL and Secret Manager, with the migration as a release job, defined in Terraform.

## How this was built

Built with Claude Code as a pair programmer, under the rules in `CLAUDE.md`.

The part worth describing is the review loop in `.claude/skills/review/`. After the checks were green, independent reviewers ran in parallel, each in a fresh context with one job: audit the build against the brief, hunt for defects, critique the interface, and audit the repo's structure. A finding was fixed only after it was reproduced. Two rounds of that loop caught what the test suite had missed, including three confirmed bugs: database errors wrote query values to the log, a NUL character in a text field returned a `500`, and check constraints were created with a doubled name prefix. Each now has a test.
