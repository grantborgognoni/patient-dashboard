# Requirements

This is the take-home brief, reproduced word for word and turned into a checklist. Each task in the brief has a checkbox. My notes are the indented bullets under a line, plus three bullets that start with *Note*, and they say where the work is. An empty box is a task I skipped, and the note under it gives the reason.

# Full Stack: Take Home

# **Healthcare Dashboard**

## **Overview**

Build a modern, scalable React (TypeScript) healthcare dashboard with a FastAPI backend and PostgreSQL database. This assessment evaluates your architectural decisions, technical choices, and ability to create maintainable and performant full-stack applications.

**Context**: You're building a patient management dashboard for a medical practice. The application will grow over time to include multiple user types, complex workflows, and real-time features.

- *Note:* [README, "How this grows"](../README.md#how-this-grows) shows where each kind of growth goes in this structure.

**Time Estimate:** We recommend spending no more than 2-4 hours on this exercise. Complete as many core tasks and stretch goals as possible within that timeframe.

- [x] No more than 2-4 hours.
  - About three hours in one sitting, reviews and fixes included, with Claude Code writing most of the code. [README, "How this was built"](../README.md#how-this-was-built) gives the full account.

**Submission Requirements**:

- [x] Share a public GitHub repository.
- [x] Comprehensive yet succinct `README.md`, with instructions to run locally.
  - [README.md](../README.md). Two commands start everything.
- [x] A functioning `docker-compose.yml` that can be used to launch the service easily.
  - `docker-compose.yml`. CI builds it, starts it and smoke-tests it.

## **Evaluation Criteria**

We'll assess your submission based on:

- Technical decision-making: architecture, library choices, state management, performance optimizations
  - [decisions.md](decisions.md): each main choice, with its reason and the option I rejected.
- Code quality and employing best practices in software development
  - Strict type checks, lint and format on both sides, enforced by `make check` and CI.
- API design and error handling
  - `backend/app/core/errors.py`: one error shape with a stable `code`, field paths and a request ID.
- Documentation and ease of local setup
  - [README.md](../README.md), this file, and [decisions.md](decisions.md).
- Correctness and completeness of each part
  - This checklist. 124 backend tests and 53 frontend tests.
- Capability of understanding and applying requirements
  - This checklist, including the lines it skips, and [README, "Gaps in the brief"](../README.md#gaps-in-the-brief).

## **Part 1: Project Foundation & Architecture**

Create a new React application and FastAPI backend from scratch, establishing your architectural foundation.

**Frontend Tasks:**

- [x] **Initialize your project,** preferably using Vite.
  - `frontend/vite.config.ts`
- [x] **Choose and configure your core dependencies**:
  - [x] UI framework/component library
    - shadcn/ui on Base UI. `frontend/src/components/ui/`
  - [x] State management solution
    - TanStack Query for server state, and the URL for list state. `frontend/src/features/patients/queries.ts`, `search.ts`
  - [x] Routing solution
    - TanStack Router, file-based. `frontend/src/routes/`
  - [x] Styling approach
    - Tailwind with design tokens for light and dark. `frontend/src/index.css`
- [x] **Set up development tooling**:
  - [x] Linting and formatting
    - oxlint and Prettier: `frontend/.oxlintrc.json`, `frontend/.prettierrc.json`. Ruff: `backend/pyproject.toml`
  - [x] TypeScript configuration
    - Strict, with `noUncheckedIndexedAccess`. `frontend/tsconfig.app.json`

**Backend Tasks:**

- [x] **Initialize a FastAPI application** with a health-check endpoint (`GET /health`) returning `{"status": "ok"}`.
  - `backend/app/main.py`
- [x] **Set up PostgreSQL** with a schema for storing patients. Ensure another developer can easily recreate this database (migrations or init scripts).
  - Alembic. `backend/alembic/versions/`. The tests build their database from it.
- [x] **Seed the database** with realistic sample data (15-20 patients minimum) on startup.
  - 150 synthetic patients with visit histories, so you can see Part 2's "100+ patients" requirement working. `backend/app/seed/`, run by `backend/scripts/start.sh`. Set `SEED_PATIENT_COUNT` to change it.

## **Part 2: Core Dashboard Implementation**

Build the main dashboard with basic navigation and a patient list loading data from the backend.

**Tasks:**

- [x] **Implement patient CRUD endpoints**:
  - [x] `GET /patients` — List patients with pagination
  - [x] `GET /patients/{id}` — Get a specific patient
  - [x] `POST /patients` — Create a patient
  - [x] `PUT /patients/{id}` — Update a patient
  - [x] `DELETE /patients/{id}` — Delete a patient
    - All five: `backend/app/patients/router.py`, `repository.py`. Tested in `backend/tests/test_patients.py`
- [x] **Create a responsive layout** with:
  - [x] Header with navigation
    - A breadcrumb trail that links up to the dashboard, and **Add patient**. `frontend/src/shell/`
  - [x] Sidebar
    - It lists the sections and saved views of the list by status, and becomes a drawer below the `lg` breakpoint.
  - [x] Main content area
- [x] **Implement a PatientList component** that displays:
  - [x] Patient cards/rows with: name, age, last visit, status
    - Rows on a wide screen, cards on a phone. `frontend/src/features/patients/components/patient-table.tsx`
  - [x] Search/filter functionality
    - `frontend/src/features/patients/components/patient-list-toolbar.tsx`, with `q` and `status` on the API
  - [x] Sorting capabilities
    - Column headers, and `sort` and `order` on the API
  - [x] Pagination or infinite scroll
    - Pagination, 20 rows a page from the server. `frontend/src/features/patients/components/list-pagination.tsx`
- [x] **Add routing** for:
  - [x] Dashboard home (/)
  - [x] Patient list (/patients)
  - [x] Individual patient view (/patients/:id)
  - [x] 404 page
    - `frontend/src/routes/`, `frontend/src/components/not-found.tsx`

**Requirements:**

- [x] List should handle 100+ patients efficiently
  - Server pagination and an indexed search column. The page never holds more than 20 rows.
- [x] Search should be non-blocking
  - Typing is local and instant. The request is debounced and cancels the one before it, and the previous rows stay on screen. `frontend/src/features/patients/queries.ts` and `components/patient-list-toolbar.tsx`
- [x] The application should be responsive for lower resolution screens
  - The list turns into cards below `md`, the sidebar into a drawer below `lg`, and the patient page reorders on a phone.
- [x] Implement proper input validation and error handling with appropriate HTTP status codes
  - `backend/app/core/errors.py`, `backend/app/patients/schemas.py`. `201`, `204`, `404`, `405`, `422`, `500` and `503` are each tested.

## **Part 3: Patient Notes**

Add the ability to attach clinical notes to patients.

**Backend Tasks:**

- [x] **Create endpoints for patient notes**:
  - [x] `POST /patients/{id}/notes` — Add a note (accepts timestamp and text content)
    - The fields are `timestamp` and `content`. `text` is accepted as another name for `content`. `timestamp` is optional.
  - [x] `GET /patients/{id}/notes` — List all notes for a patient
  - [x] `DELETE /patients/{id}/notes/{note_id}` — Delete a note
    - All three: `backend/app/notes/`. Tested in `backend/tests/test_notes.py`
- [x] **Create a summary endpoint** (`GET /patients/{id}/summary`) that synthesizes a human-readable summary from the patient's profile and notes. The summary should include:
  - [x] Basic patient identifiers (name, age, blood type)
  - [x] A coherent narrative generated from the notes
  - [x] Key clinical information (conditions, allergies)
    - `backend/app/summary/`. The response has the whole text as `summary`, and its parts and facts as separate fields.

    *Hint: an LLM can be helpful here, but a simple template-based approach is also acceptable.*

    - Both. A template writes the narrative by default. With `ANTHROPIC_API_KEY` set, a model writes it, with the template as the fallback. Code writes the identifiers and clinical facts either way. Evaluated in `backend/evals/`.

**Frontend Tasks:**

- [x] **Add a notes section** to the patient detail view:
  - [x] Display existing notes with timestamps
  - [x] Form to add new notes
  - [x] Delete functionality
    - `frontend/src/features/notes/components/`
- [x] **Add a summary view** that displays the generated patient summary.
  - `frontend/src/features/summary/components/summary-section.tsx`. It shows the narrative. The identifiers and clinical facts are in the band directly above it, so the card doesn't repeat them.

## **Part 4: State & Form Management**

Add patient creation/editing with form handling.

**Tasks:**

- [x] **Build a patient form** with:
  - [x] Personal information (name, DOB, contact, address)
  - [x] Medical information (allergies, conditions, blood type, status)
    - `frontend/src/features/patients/components/patient-form.tsx`
- [x] **Implement form features**:
  - [x] Client-side and server-side validation
    - `frontend/src/features/patients/form-schema.ts` and `backend/app/patients/schemas.py`
  - [x] Meaningful error messages displayed to the user
    - A server error is shown on the field that caused it. `backend/app/core/errors.py` rewrites Pydantic's wording into plain language.
- [x] **Error handling** for:
  - [x] Network failures
    - The form says what happened and keeps what was typed. `frontend/src/api/client.ts`
  - [x] Validation errors
    - Both kinds of failure are tested in `frontend/src/features/patients/components/patient-form.test.tsx`

## **Part 5: Containerization**

Package everything for easy local development.

**Tasks:**

- [x] Create a `Dockerfile` for the FastAPI backend.
  - `backend/Dockerfile`
- [x] Create a `Dockerfile` for the React frontend (or serve via the backend).
  - `frontend/Dockerfile`
- [x] Create a `docker-compose.yml` that starts:
  - [x] Backend API
  - [x] PostgreSQL database
  - [x] Frontend
- [x] Include `.env.example` with required environment variables.

## **Stretch Goals (Choose Based on Time & Strengths)**

Choose 1-2 individual features from the list below that best demonstrate your expertise and/or interests:

- *Note:* The two I chose are **Implement request logging middleware** and **Unit tests for API endpoints**. [README, "Scope"](../README.md#scope) says why those two.
- *Note:* I ticked eight more boxes, which is more than the brief asked for. Each one below is marked as needed by a core task, as configuration, or as an extra.

### **Performance Optimization**

- [ ] Implement virtualization for large patient lists
  - Skipped. Server pagination never puts more than 20 rows on the page.
- [x] Add code splitting and lazy loading
  - Configuration. The router plugin makes one chunk per route. `frontend/vite.config.ts`
- [ ] Optimize re-renders with memoization
  - Skipped. A memoized table was measured and made no difference at 20 rows, so it was removed.

### **Advanced Backend**

- [x] Add sorting/filtering query parameters to list endpoint
  - Needed by a core task: Part 2's list.
- [x] Implement request logging middleware
  - **Chosen.** `backend/app/core/middleware.py`
- [x] Add database migrations with Alembic
  - Needed by a core task: Part 1's recreatable schema.

### **Advanced UI/UX**

- [x] Dark/light theme switching
  - An extra. `frontend/src/shell/theme-toggle.tsx`
- [ ] Advanced search with filters
  - Skipped. The status filter on the list is Part 2's filter, not advanced search.
- [x] Data visualization (patient status chart)
  - An extra. `frontend/src/features/dashboard/components/status-chart.tsx`

### **Testing & Quality**

- [x] Unit tests for API endpoints
  - **Chosen.** `backend/tests/`, run against Postgres.
- [x] Component tests for critical UI
  - An extra. `frontend/src/**/*.test.tsx`
- [ ] E2E tests for main user journeys
  - Skipped. CI smoke-tests the Docker stack. A browser journey is the next test to add.

### **Developer Experience**

- [x] Set up CI/CD pipeline configuration
  - An extra. `.github/workflows/ci.yml`
- [x] Hot reloading in Docker for both frontend and backend
  - An extra. `docker-compose.dev.yml`, or `make dev`
