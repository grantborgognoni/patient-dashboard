# Patient Dashboard

A patient management dashboard for a medical practice. Staff search and sort the patient list, open a patient's record, keep clinical notes, and read a generated summary.

React and TypeScript on Vite, FastAPI, and PostgreSQL. Two commands start all of it.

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

The first start builds the images, runs the database migration and seeds 150 synthetic patients with about 600 notes. Stop it with `Ctrl+C`. To start again from an empty database, run `docker compose down --volumes`. If a port is taken, change `WEB_PORT`, `API_PORT` or `DB_PORT` in `.env`.

A template writes the patient summary by default. To have a language model write the narrative, set `ANTHROPIC_API_KEY` in `.env` and start the stack again. Each summary is then one paid model call.

## Find your way around

| If you want | Go to |
|---|---|
| The brief as a checklist, with the file that meets each line | [docs/requirements.md](docs/requirements.md) |
| The main decisions, each with its reason and what was rejected | [docs/decisions.md](docs/decisions.md): [across the stack](docs/decisions.md#across-the-stack), [backend](docs/decisions.md#backend), [frontend](docs/decisions.md#frontend), [product](docs/decisions.md#product) |
| The summary eval and its results | [backend/evals/BASELINE.md](backend/evals/BASELINE.md), cases in [summary_cases.md](backend/evals/summary_cases.md) |
| The backend | [backend/app/](backend/app/), tests in [backend/tests/](backend/tests/) |
| The frontend | [frontend/src/](frontend/src/) |
| The rules a coding agent works under here | [CLAUDE.md](CLAUDE.md), review workflow in [.claude/skills/review/](.claude/skills/review/SKILL.md) |

## What to look at first

Five decisions shape the rest.

1. **One API contract, generated.** FastAPI's OpenAPI spec produces the frontend's types, and CI fails when either side drifts. See [openapi.json](openapi.json) and [schema.ts](frontend/src/api/schema.ts).
2. **`PUT` can't erase data by omission.** Every field is required on update, so a client that forgets `allergies` gets a `422`. See [patients/schemas.py](backend/app/patients/schemas.py).
3. **Code writes the facts, a model writes only the narrative.** The model is optional, receives no identifier fields, and falls back to a template. An eval guards it. See [backend/app/summary/](backend/app/summary/) and [backend/evals/](backend/evals/).
4. **Patient data stays out of the logs.** No query strings, no bodies, no SQL values, in the API or the proxy. CI sends a search and fails if the term reaches any log. See [middleware.py](backend/app/core/middleware.py) and [nginx.conf](frontend/nginx.conf).
5. **List state lives in the URL.** Search, filters, sort and page are validated URL parameters, so a view is a link and Back works. See [search.ts](frontend/src/features/patients/search.ts) and [queries.ts](frontend/src/features/patients/queries.ts).

The rest, with reasons and rejected options: [docs/decisions.md](docs/decisions.md).

## Gaps in the brief

The brief leaves some things open. These are the ones that changed the design, and what I did about each.

| The brief says | What it leaves open | What I did |
|---|---|---|
| A note "accepts timestamp and text content" | The field names, and whether the time is required | The body takes `content`, and `text` as another name for it. `timestamp` is optional and defaults to the server's time. It can't be in the future or before 1900. |
| The list shows "last visit" | No visit is defined anywhere | It is a date on the patient record, set in the form. A note doesn't move it, because a note can record a phone call. |
| The list shows "status" | No values are given | Three: critical, active and inactive. Sorting by status sorts by urgency, not by the alphabet. |
| Seed "15-20 patients minimum" | Part 2 asks for a list that handles 100 or more | The seed makes 150, so paging, search and sort can be seen working. `SEED_PATIENT_COUNT` changes it. |
| The summary view "displays the generated patient summary" | The summary repeats the name, age and allergies shown just above it | The API returns the whole summary. The page shows the narrative, under a band that already states the rest. |
| Nothing about sign-in | The data is patient data | No sign-in is built. Patient data still stays out of the logs and out of the model's prompt, and [Limits](#limits-and-next-steps) lists what real data needs first. |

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

Both sides are organized by feature (`patients`, `notes`, `summary`), not by layer, so a change touches one folder on each side. The frontend has one import direction, enforced by lint: shared code, then `features`, then `shell` and `routes`.

### How this grows

The brief says the app will grow to more user types, complex workflows and real-time features. Each has a place in this structure:

| Growth | Where it lands |
|---|---|
| More user types | A new `backend/app/auth/` feature with a dependency that every router takes, next to `PatientDep`, and a guard in `routes/__root.tsx`. A `401` and a `403` each get a code in the error envelope. |
| Complex workflows | A workflow is a new feature folder on each side. Long-running work moves out of the request into a durable workflow engine such as Temporal or Restate, and the summary's model call is the first candidate. A repository commits its own write today, so a step that must share a transaction with that write needs the commit moved to the request boundary first. |
| Real-time | The server pushes an event that names what changed, over server-sent events, fed by Postgres `LISTEN` and `NOTIFY` or by a broker once there are several API processes. The client turns each event into an `invalidateQueries` call with the keys in `patientKeys`. Components don't change, because they already read from the query cache. |

## API

| Method | Path | Result |
|---|---|---|
| `GET` | `/health` | `{"status": "ok"}`. `/health/ready` also checks the database, and answers `503` when it can't be reached. |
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

The narrative is the one output a language model writes, so it has an eval: 16 synthetic charts, four code checks, and a judge that is a different model from the writer. The judge is tested first on summaries with known answers. The charts include a prompt injection typed into a note and a name typed into a note.

The model (`claude-opus-5-5`) passed 48 of 48 runs. The template passed 13 of 16 cases, and building the eval fixed two template bugs before any paid call. Results: [backend/evals/BASELINE.md](backend/evals/BASELINE.md). `make eval-template` is free. `make eval` reads the key from `.env` and costs about $0.50.

## Scope

Parts 1 to 5 of the brief are complete. [docs/requirements.md](docs/requirements.md) is the brief itself as a checklist.

The brief asks for one or two stretch features. I chose two, for one reason: this is patient data, and an agent wrote most of the code.

- **Request logging middleware.** One structured line per request, with a request ID and never a patient's name. A log like that is also how you audit what an automated agent did.
- **Unit tests for API endpoints.** 124 tests run against a real Postgres built from the migration. Tests are how I trust code I didn't type.

Grade those two. Eight more stretch boxes are ticked, which is more than the brief asked for:

- Two that a core task needed: sort and filter parameters, and a migration.
- One that is a line of configuration: a chunk per route.
- Five extras: theme switching, the status chart, component tests, CI and hot reload.

The summary eval is also beyond the brief. I'd keep it before any of the five extras, because a model's output with no eval is a guess.

Skipped: list virtualization and memoization, because a page never holds more than 20 rows and a measured memo made no difference. Also skipped: advanced search and browser end-to-end tests.

## Develop

`make help` lists every command.

| Command | What it does |
|---|---|
| `make dev` | Starts the stack with hot reload for the backend and the frontend. Needs Docker Compose 2.24 or later. |
| `make check` | Runs the checks from CI's backend and frontend jobs, including the contract check. |
| `make test` | Runs the API tests against Postgres and the component tests. |
| `make api-types` | Regenerates `openapi.json` and the frontend's API types from the backend. |
| `make hooks` | Installs a pre-commit hook that runs format and lint checks. |

To run the backend and frontend on your machine, with only the database in Docker, install [uv](https://docs.astral.sh/uv/), Node 24 and `make`. uv downloads the right Python and manages the virtualenv.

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
- **Summary caching, and a vendor agreement before real notes reach a model.** Each view of a summary is a model call today. The seed data is synthetic.
- **Coded vocabularies.** Conditions and allergies are free text, not ICD-10 or RxNorm codes.
- **Deployment.** Nothing is deployed, so there is no infrastructure code. On GCP this maps to Cloud Run, Cloud SQL and Secret Manager, with the migration as a release job, defined in Terraform.

## How this was built

Built in about three hours in one sitting, with Claude Code writing most of the code under the rules in [CLAUDE.md](CLAUDE.md). I made the decisions and did not type most of the code. My part was direction and review: I questioned the library and structure choices instead of reusing my last project's stack, asked for the eval, asked for the brief to be reproduced as the checklist, and set up the independent reviews below.

The review loop is in [.claude/skills/review/](.claude/skills/review/SKILL.md). Independent reviewers ran in parallel, each in a fresh context with one job: audit the build against the brief, hunt for defects, or critique the interface. A finding was fixed only after it was reproduced. Two rounds caught three bugs the tests had missed, including database errors that wrote query values to the log.

A last panel of six reviewers, one for each evaluation criterion in the brief, found more. A request that raced a delete returned a `500`. A note typed for one patient could be saved to the next patient opened. A note dated in year 1 broke that patient's summary. Each was reproduced with a failing test, then fixed. The panel also called a command palette excess, so it was removed.

The commits were made in batches after the work, so the history is a logical outline of the build, not a timeline of it.
