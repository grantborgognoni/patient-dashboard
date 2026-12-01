# Patient Dashboard

A patient management dashboard for a medical practice. Staff search and sort the patient list, open a patient's record, keep clinical notes, and read a generated summary. It is built with React and TypeScript on Vite, FastAPI, and PostgreSQL.

To check it against the brief, start with [docs/requirements.md](docs/requirements.md), which is the brief as a checklist with the file that meets each line. [docs/decisions.md](docs/decisions.md) gives each main decision with its reason and the option I rejected.

## Run it

You need Docker. Two commands start everything:

```sh
cp .env.example .env
docker compose up --build
```

The app is at http://localhost:3000 and the API at http://localhost:8000, with interactive API docs at http://localhost:8000/docs.

The first start builds the images, runs the database migration and seeds 150 synthetic patients with about 600 notes. Stop it with `Ctrl+C`. To start again from an empty database, run `docker compose down --volumes`. If a port is taken, change `WEB_PORT`, `API_PORT` or `DB_PORT` in `.env`.

A template writes the summary's narrative by default. To have a language model write it instead, set `ANTHROPIC_API_KEY` in `.env` and start the stack again. Each summary is then one paid model call.

![The patient page, with the identity band, summary and notes](docs/screenshots/patient-detail.jpg)

| Dashboard | Patient list |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.jpg) | ![Patient list](docs/screenshots/patient-list.jpg) |

## Key decisions

Five decisions shape the rest.

1. **One API contract, generated.** FastAPI's OpenAPI spec produces the frontend's types, and CI fails when either is out of date. See [openapi.json](openapi.json) and [schema.ts](frontend/src/api/schema.ts).
2. **`PUT` can't erase data by omission.** Every field is required on update, so a client that forgets `allergies` gets a `422`. See [patients/schemas.py](backend/app/patients/schemas.py).
3. **Code writes the facts, and a model writes only the narrative.** The model is optional and receives no identifier fields, and if it fails a template writes the narrative instead. See [backend/app/summary/](backend/app/summary/) and [backend/evals/](backend/evals/).
4. **Patient data stays out of the logs.** Neither the API nor the proxy logs query strings, bodies or SQL values, and CI sends a search and fails if the term reaches any log. See [middleware.py](backend/app/core/middleware.py) and [nginx.conf](frontend/nginx.conf).
5. **List state lives in the URL.** Search, filters, sort and page are validated URL parameters, so any view is a link you can share and Back works. See [search.ts](frontend/src/features/patients/search.ts) and [queries.ts](frontend/src/features/patients/queries.ts).

## Summary eval

The narrative is the one output a language model writes, so it has an eval. The model (`claude-opus-5-5`) passed 48 of 48 runs. The template passed 13 of 16 cases, and building the eval fixed two template bugs before any paid call. The full results are in [BASELINE.md](backend/evals/BASELINE.md).

The eval has 16 synthetic charts, four code checks, and a judge that is a different model from the writer and is itself tested first on summaries with known answers. The [charts](backend/evals/summary_cases.md) include a prompt injection typed into a note and a name typed into a note.

`make eval-template` is free, and `make eval` reads the key from `.env` and costs about $0.50.

## Scope

Parts 1 to 5 of the brief are complete. The brief also asks for one or two stretch features, and I chose two, because this is patient data and [an agent wrote most of the code](#how-this-was-built):

- **Request logging middleware.** One structured line per request, with a request ID and never a patient's name. A log like that is also how you audit what an automated agent did.
- **Unit tests for API endpoints.** 124 tests in [backend/tests/](backend/tests/) run against a real Postgres built from the migration. Tests are how I trust code I didn't type.

Grade those two. I ticked eight more stretch boxes, which is more than the brief asked for:

- Two that a core task needed: sort and filter parameters, and a migration.
- One that is a line of configuration: a chunk per route.
- Five extras: theme switching, the status chart, component tests, CI and hot reload.

The summary eval is beyond the brief too. If something had to go, I'd cut the five extras before the eval, because a model's output with no eval is a guess.

I skipped list virtualization and memoization, because a page never holds more than 20 rows, and I also skipped advanced search and browser end-to-end tests.

## Gaps in the brief

The brief leaves some things open. These are the ones that changed the design, and what I did about each.

| The brief says | What it leaves open | What I did |
|---|---|---|
| A note "accepts timestamp and text content" | The field names, and whether the time is required | The body takes `content`, and `text` as another name for it. `timestamp` is optional and defaults to the server's time. |
| The list shows "last visit" | No visit is defined anywhere | It is a date on the patient record, set in the form. A note doesn't move it, because a note can record a phone call. |
| The list shows "status" | No values are given | There are three: critical, active and inactive. Sorting by status sorts by urgency, not by the alphabet. |
| Seed "15-20 patients minimum" | Part 2 asks for a list that handles 100 or more | The seed makes 150, so you can see paging, search and sort working. |
| The summary view "displays the generated patient summary" | The summary repeats the name, age and allergies shown just above it | The API returns the whole summary. The page shows the narrative, under a band that already states the rest. |
| Nothing about sign-in | The data is patient data | No sign-in is built. [Limits](#limits-and-next-steps) lists what real data needs first. |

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
    api -.->|"notes and clinical facts, no identifier fields"| model
```

Both sides are organized by feature (`patients`, `notes`, `summary`), not by layer, so a change touches one folder on each side. The frontend has one import direction, enforced by lint: `shell` and `routes` import from `features`, and `features` import from shared code, never the reverse.

### How this grows

The brief says the app will grow to more user types, complex workflows and real-time features. Each has a place in this structure.

- **More user types.** These arrive as a `backend/app/auth/` feature with a dependency that every router takes, next to `PatientDep`, and a guard in `routes/__root.tsx`. A `401` and a `403` each get a code in the error envelope.
- **Complex workflows.** A workflow is a feature folder on each side. Long-running work moves out of the request into a durable workflow engine such as Temporal or Restate, and the summary's model call is the first candidate. A repository commits its own write today, so a step that must share a transaction with that write needs the commit moved to the request boundary first.
- **Real-time features.** The server pushes an event that names what changed, over server-sent events, fed by Postgres `LISTEN` and `NOTIFY` or by a broker once there are several API processes. The client turns each event into an `invalidateQueries` call with the keys in `patientKeys`. Components don't change, because they already read from the query cache.

## Limits and next steps

This take-home names some production concerns without building them:

- **Authentication, roles and an audit trail.** Real patient data needs all three first.
- **Soft delete.** `DELETE` removes the row, as the brief asks, but a clinical record is normally retired, not erased.
- **Concurrent edits.** The last save wins. An `ETag` with `If-Match` on `PUT` would reject the stale one.
- **Summary caching.** Each view of a summary is a model call today.
- **A vendor agreement before real notes reach a model.** The seed data is synthetic.
- **Coded vocabularies.** Conditions and allergies are free text, not ICD-10 or RxNorm codes.
- **Deployment.** Nothing is deployed, so there is no infrastructure code. On GCP this maps to Cloud Run, Cloud SQL and Secret Manager, all defined in Terraform, with the migration as a release job.

## How this was built

This was built in about three hours, in one sitting. I made the decisions: the architecture, the libraries, the structure and the scope. Claude Code wrote most of the code, under the rules in [CLAUDE.md](CLAUDE.md). I also asked for the eval, had the brief reproduced as the checklist, and set up the independent reviews.

The [review loop](.claude/skills/review/SKILL.md) ran independent reviewer agents in parallel, each in a fresh context with one job: audit the build against the brief, hunt for defects, or critique the interface. A finding was fixed only after it was reproduced. Two rounds caught three bugs the tests had missed, including database errors that wrote query values to the log.

A final panel of six reviewers, one for each evaluation criterion in the brief, found more: a request that raced a delete returned a `500`, a note typed for one patient could be saved to the next patient opened, and a note dated in year 1 broke that patient's summary. Each was reproduced with a failing test, then fixed. The panel also called a command palette excess, so it was removed.

The commits were made in batches after the work, so the history is a logical outline of the build, not a timeline of it.

## API

The routes are the ones the brief lists, plus two: `GET /patients/stats` returns counts by status for the dashboard, and `GET /health/ready` also checks the database and answers `503` when it can't be reached. The full contract is in [openapi.json](openapi.json).

Every error has one shape, and clients branch on `code`. The `request_id` is also in the `X-Request-ID` header and on every log line for that request.

```json
{
  "error": "The request has invalid fields.",
  "code": "VALIDATION_ERROR",
  "request_id": "3691e0e76a094737acba1ae7c41ab5c8",
  "details": [{ "field": "email", "message": "Enter a valid email address." }]
}
```

## Develop

`make help` lists every command. `make dev` starts the stack with hot reload for the backend and the frontend, and needs Docker Compose 2.24 or later. `make check` runs the checks from CI's backend and frontend jobs, including the contract check.

To run the backend and frontend on your machine, with only the database in Docker, install [uv](https://docs.astral.sh/uv/), Node 24 and `make`. uv downloads the right Python and manages the virtualenv.

```sh
make install
docker compose up -d db
cd backend && uv run alembic upgrade head && uv run python -m app.seed && uv run uvicorn app.main:app --reload
cd frontend && npm run dev   # in a second terminal, then open http://localhost:5173
```
