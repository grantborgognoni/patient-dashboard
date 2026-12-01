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

## Find your way around

| If you want | Go to |
|---|---|
| The brief as a checklist, with the file that meets each line | [docs/requirements.md](docs/requirements.md) |
| Every decision, its reason, and what was rejected | [docs/decisions.md](docs/decisions.md): [across the stack](docs/decisions.md#across-the-stack), [backend](docs/decisions.md#backend), [frontend](docs/decisions.md#frontend), [product](docs/decisions.md#product) |
| The summary eval and its results | [backend/evals/BASELINE.md](backend/evals/BASELINE.md), cases in [summary_cases.md](backend/evals/summary_cases.md) |
| The backend | [backend/app/](backend/app/), tests in [backend/tests/](backend/tests/) |
| The frontend | [frontend/src/](frontend/src/) |
| The rules a coding agent works under here | [CLAUDE.md](CLAUDE.md), review workflow in [.claude/skills/review/](.claude/skills/review/SKILL.md) |

## What to look at first

Five decisions shape the rest. Each has the file where you can see it.

1. **One API contract, generated.** FastAPI's OpenAPI spec produces the frontend's types, and CI fails when either side drifts. See [openapi.json](openapi.json) and [schema.ts](frontend/src/api/schema.ts).
2. **`PUT` can't erase data by omission.** Every field is required on update, so a client that forgets `allergies` gets a `422`. See [patients/schemas.py](backend/app/patients/schemas.py).
3. **Code writes the facts, a model writes only the narrative.** The summary's name, age, blood type and allergies come straight from the database. A language model is optional, receives no identifier fields, and falls back to a template. An eval with 16 synthetic charts guards it. See [backend/app/summary/](backend/app/summary/) and [backend/evals/](backend/evals/).
4. **Patient data stays out of the logs.** Request logs leave out query strings and bodies, database errors hide their values, and the nginx proxy logs paths without query strings. CI sends a search and fails if the term reaches any log. See [middleware.py](backend/app/core/middleware.py), [test_requests.py](backend/tests/test_requests.py) and [nginx.conf](frontend/nginx.conf).
5. **List state lives in the URL.** Search, filters, sort and page are validated URL parameters, so a view is a link and Back works. Search is debounced and cancels stale requests. See [search.ts](frontend/src/features/patients/search.ts), [queries.ts](frontend/src/features/patients/queries.ts) and [patient-list-toolbar.tsx](frontend/src/features/patients/components/patient-list-toolbar.tsx).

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

The API contract flows one way: Pydantic schemas produce `openapi.json`, which produces the frontend's types in `src/api/schema.ts`. `make api-types` regenerates both, and CI fails when either is stale.

Both sides are organized by feature (`patients`, `notes`, `summary`), not by layer, so a change touches one folder on each side.

The frontend has three layers and one import direction, enforced by lint: shared code (`api`, `components`, `hooks`, `lib`) imports nothing above it, `features` import shared code, and `shell` and `routes` compose features.

### How this grows

The brief says the app will grow to more user types, complex workflows and real-time features. Each has a place in this structure:

| Growth | Where it lands |
|---|---|
| More user types | A new `backend/app/auth/` feature with a FastAPI dependency that every router takes, next to `PatientDep`. On the frontend, a guard in `routes/__root.tsx`. The error envelope already has room for `401` and `403` codes. |
| Complex workflows | A workflow is a new feature folder on each side. Long-running work moves out of the request into a durable workflow engine, and the API only starts it and reads its state. The summary's model call is the first candidate. |
| Real-time | The server pushes an event that names what changed. The client turns it into a `queryClient.invalidateQueries` call with the keys in `patientKeys`. No component changes, because components already read from the query cache. |

## Where things are

[docs/requirements.md](docs/requirements.md) is the brief, line by line, with a checkbox and the file that meets each line. The layout in one view:

```
backend/app/
  core/        Config, database session, error envelope, request logging
  patients/    Model, schemas, queries, routes
  notes/       The same four files
  summary/     Template writer, optional model writer, fallback
  seed/        Synthetic data
backend/evals/ The summary eval
backend/tests/ API tests, run against Postgres
frontend/src/
  api/         Generated types and the one fetch client
  features/    patients, notes, summary, dashboard: queries and components
  shell/       Sidebar, breadcrumb header, command palette
  routes/      One thin file per URL
  components/  Shared pieces, and shadcn/ui in ui/
openapi.json   The API contract
```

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

The narrative is the one output a language model writes, so it has an eval. Sixteen synthetic charts cover routine follow-ups, an urgent last note, a prompt injection typed into a note, a name typed into a note, and clinical shorthand. Four code checks and a judge, which is a different model from the writer, grade each summary. The judge is tested first on summaries with known answers.

| Writer | Result |
|---|---|
| Model (`claude-opus-5-5`), 3 runs per case | 48 of 48 runs pass all six checks |
| Template, code checks only | 13 of 16 cases pass |

Building it fixed two template bugs before any model call. Details: [backend/evals/BASELINE.md](backend/evals/BASELINE.md). `make eval-template` is free. `make eval` needs a key and costs about $0.50.

## Scope

Parts 1 to 5 of the brief are complete. [docs/requirements.md](docs/requirements.md) is the brief itself as a checklist.

The brief asks for one or two individual stretch features. The two chosen:

- **Unit tests for API endpoints.** 104 backend tests run against a real Postgres built from the migration.
- **Request logging middleware.** One structured line per request, written so a patient's name can't reach the log.

This submission includes more than two. The brief also says to complete as many stretch goals as possible within the timeframe, and the build took about two hours. The checklist marks each extra as needed by a core task (sort and filter, Alembic, component tests) or as something that came with the design (route chunks, themes, the status chart, CI, hot reload).

Skipped on purpose: list virtualization, because server pagination never puts more than 20 rows on the page, and browser end-to-end tests.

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

Built in about two hours in one sitting, with Claude Code writing most of the code under the rules in [CLAUDE.md](CLAUDE.md). My part was the direction: questioning the library and structure choices, setting the scope, asking for the eval and the independent reviews, and deciding what to cut.

The part worth describing is the review loop in [.claude/skills/review/](.claude/skills/review/SKILL.md). After the checks were green, independent reviewers ran in parallel, each in a fresh context with one job: audit the build against the brief, hunt for defects, critique the interface, and audit the repo's structure. A finding was fixed only after it was reproduced. Two rounds of that loop caught what the test suite had missed, including three confirmed bugs: database errors wrote query values to the log, a NUL character in a text field returned a `500`, and check constraints were created with a doubled name prefix. Each now has a test.

The commits were made in batches after the work, so the history is a logical outline of the build, not a timeline of it.
