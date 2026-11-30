# Requirements

The brief, restated as a checklist. Each line has its status and the file that meets it. Update this file in the same change as the code it describes.

The brief also asks for a public repository, a README with instructions to run locally, and a working `docker-compose.yml`. It grades technical decisions, code quality, API design and error handling, documentation, correctness, and how well the requirements were understood. The decisions are in [decisions.md](decisions.md).

## Part 1: Foundation

| Requirement | Status | Where |
|---|---|---|
| React project on Vite, in TypeScript | Done | `frontend/vite.config.ts`, `frontend/tsconfig.app.json` |
| UI component library | Done | shadcn/ui on Base UI, `frontend/src/components/ui/` |
| State management | Done | TanStack Query for server state, the URL for list state, `frontend/src/features/patients/queries.ts`, `search.ts` |
| Routing | Done | TanStack Router, `frontend/src/routes/` |
| Styling | Done | Tailwind with design tokens, `frontend/src/index.css` |
| Linting and formatting | Done | oxlint and Prettier, `frontend/.oxlintrc.json`. Ruff and mypy, `backend/pyproject.toml` |
| `GET /health` returns `{"status": "ok"}` | Done | `backend/app/main.py` |
| PostgreSQL schema another developer can recreate | Done | Alembic, `backend/alembic/versions/` |
| Seed at least 15 to 20 realistic patients on startup | Done | 150 synthetic patients with visit histories, so the list requirement below (100 or more) can be seen working. `backend/app/seed/`, run by `backend/scripts/start.sh` |

## Part 2: Dashboard

| Requirement | Status | Where |
|---|---|---|
| `GET /patients` with pagination | Done | `backend/app/patients/router.py`, `repository.py` |
| `GET`, `POST`, `PUT`, `DELETE` on a patient | Done | `backend/app/patients/router.py` |
| Responsive layout: header with navigation, sidebar, main area | Done | The header holds the breadcrumb trail (links up to the dashboard), the patient search and **Add patient**. The sidebar holds the sections. `frontend/src/components/layout/` |
| Patient list with name, age, last visit and status | Done | `frontend/src/features/patients/components/patient-table.tsx` |
| Search and filter | Done | `patient-list-toolbar.tsx`, and `q` and `status` on the API |
| Sorting | Done | Column headers, and `sort` and `order` on the API |
| Pagination | Done | `list-pagination.tsx`, 20 rows a page from the server |
| Routes `/`, `/patients`, `/patients/:id` and a 404 | Done | `frontend/src/routes/`, `frontend/src/components/not-found.tsx` |
| Handles 100 or more patients efficiently | Done | Server pagination, an indexed search column, and a memoized table. The page never holds more than 20 rows |
| Non-blocking search | Done | Debounce, request cancellation and kept rows, `queries.ts`, `patient-list-toolbar.tsx` |
| Responsive at low resolutions | Done | Cards below `md`, drawer below `lg` |
| Validation and error handling with correct status codes | Done | `backend/app/core/errors.py`, `backend/tests/` |

## Part 3: Notes

| Requirement | Status | Where |
|---|---|---|
| `POST /patients/{id}/notes` with a timestamp and text | Done | `backend/app/notes/`. The text field is `content`, and `text` is also accepted |
| `GET /patients/{id}/notes` | Done | `backend/app/notes/router.py` |
| `DELETE /patients/{id}/notes/{note_id}` | Done | `backend/app/notes/router.py` |
| `GET /patients/{id}/summary`: a human-readable summary with identifiers (name, age, blood type), a coherent narrative from the notes, and key clinical information (conditions, allergies) | Done | `backend/app/summary/`. A template writes the narrative, or a language model when a key is set. Evaluated in `backend/evals/` |
| Notes section: list with timestamps, add form, delete | Done | `frontend/src/features/notes/components/notes-section.tsx` |
| Summary view | Done | `frontend/src/features/summary/components/summary-section.tsx` |

## Part 4: Forms

| Requirement | Status | Where |
|---|---|---|
| Form with personal information (name, date of birth, contact, address) and medical information (allergies, conditions, blood type, status) | Done | `frontend/src/features/patients/components/patient-form.tsx` |
| Client-side validation | Done | `frontend/src/features/patients/form-schema.ts` |
| Server-side validation | Done | `backend/app/patients/schemas.py` |
| Meaningful error messages | Done | `backend/app/core/errors.py`, and server errors set on the matching field |
| Handling of network failures and validation errors | Done | `frontend/src/api/client.ts`. A failed save keeps what was typed. Both are tested in `patient-form.test.tsx` |

## Part 5: Containers

| Requirement | Status | Where |
|---|---|---|
| Dockerfile for the backend | Done | `backend/Dockerfile` |
| Dockerfile for the frontend | Done | `frontend/Dockerfile` |
| `docker-compose.yml` with API, database and frontend | Done | `docker-compose.yml` |
| `.env.example` | Done | `.env.example` |

## Stretch goals

The brief says to choose one or two areas. The two chosen are **advanced backend** and **testing and quality**. The rest of this table lists what came with the design at little cost, and what was skipped.

| Goal | Status | Where |
|---|---|---|
| Sort and filter parameters on the list endpoint | Chosen | `backend/app/patients/schemas.py` (`PatientListParams`) |
| Request logging middleware | Chosen | `backend/app/core/middleware.py` |
| Alembic migrations | Chosen | `backend/alembic/` |
| Unit tests for API endpoints | Chosen | `backend/tests/` |
| Component tests for critical UI | Chosen | `frontend/src/**/*.test.tsx` |
| Code splitting | Came with the design | Router plugin in `frontend/vite.config.ts` |
| Memoization | Came with the design | `PatientTable` is memoized, with stable callbacks and a memoized empty state from the list page |
| Dark and light themes | Came with the design | `frontend/src/index.css`, `theme-toggle.tsx` |
| Search with filters | Came with the design | Status filters, and a command palette that loads on first use |
| Patient status chart | Came with the design | `frontend/src/features/dashboard/components/status-chart.tsx` |
| CI configuration | Came with the design | `.github/workflows/ci.yml` |
| Hot reload in Docker | Came with the design | `docker-compose.dev.yml` |
| List virtualization | Skipped | Server pagination makes it unnecessary |
| End-to-end tests | Skipped | CI smoke-tests the Docker stack. A Playwright journey is the next test to add |
