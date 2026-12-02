# Decisions

These are the main technical choices in this project, each with its reason and the option I rejected. The product choices at the end have a reason only. The README's [Key decisions](../README.md#key-decisions) picks out the five to read first.

## Across the stack

| Decision | Reason | Rejected |
|---|---|---|
| The backend's OpenAPI spec is the single contract. The frontend's types are generated from it, and CI fails when either side drifts. | An API change breaks the frontend build, not production. No API type is written twice by hand. The form's zod schema does repeat a few limits, for the reason in the next row. | Hand-written TypeScript interfaces, which drift silently. |
| Validation has three layers: Pydantic at the API, constraints in Postgres, and zod in the form. | Pydantic is the authority. Postgres guards against any writer that skips the API. zod only gives faster feedback. | Client-only validation, or trusting the API layer alone. |
| The browser calls `/api` on its own origin. Vite proxies it in development and nginx in production. | No CORS configuration and no API URL baked into the build. The same image runs anywhere. | A `VITE_API_URL` setting plus CORS. |
| The code is organized by feature on both sides. | The brief says the app grows to more user types and workflows. Features can be added and removed as folders. | Folders by layer (`models/`, `schemas/`, `routers/`), which spread one change across the tree. |

## Backend

### Data and schema

| Decision | Reason | Rejected |
|---|---|---|
| SQLAlchemy 2 with separate Pydantic schemas. | The table shape and the API shape change for different reasons. The list endpoint returns a slimmer shape than the detail endpoint. | SQLModel, which merges the two and couples the API to the table. |
| Async SQLAlchemy with psycopg 3. | Requests are I/O bound, and the summary can wait on a language model. One driver serves the async app and the sync migrations. | Sync endpoints, which are simpler but hold a thread during a slow model call. |
| Alembic migrations, written by hand, run by the container before the app starts. | The migration creates an extension and a sequence, which autogenerate doesn't emit, and its constraint names are pinned by a test. The tests build their schema from it. In production, migrations run as a release step, not on every replica. | `create_all()` at startup. |
| UUID primary keys, plus a readable record number (`MRN-100001`) from a Postgres sequence. | A patient URL can't be guessed or counted. Staff still get a short number to read aloud and search. | Serial integer IDs in URLs. |
| Status and blood type are text with a `CHECK` constraint. | Adding a value is an ordinary migration. | Native Postgres enums, which need `ALTER TYPE` and can't drop a value. |
| Search uses one generated column (`search_text`) with a trigram index. | Search is one indexed predicate across name, record number and email, in any word order. A trigram index needs three characters, so a one or two letter search scans the table. | `ILIKE` on first name, last name, record number and email, joined by `OR`, which can't use one index. |

### API behavior

| Decision | Reason | Rejected |
|---|---|---|
| Offset pagination with a total count and a stable sort. | The UI needs page numbers and sorting by any column. The unique tiebreaker stops a row appearing on two pages. | Keyset pagination, which suits very large tables but removes page numbers. |
| `PUT` requires every field. An omitted field is a `422`. | `PUT` replaces the record. A client that forgets `allergies` must not erase them. | Defaults on the update schema, which turn a missing field into a silent wipe. |
| `PUT` ignores unknown fields. `POST` rejects them. | A client can `PUT` back exactly what `GET` returned, read-only fields included. On `POST` most fields are optional, so a misspelled `allergys` must fail and not create a patient with no allergies. | One rule for both, which either breaks the round trip or hides the typo. |
| An unknown query parameter on the list is a `422`. | Ignoring a misspelled filter returns every patient and looks like a filtered answer. | Silently ignoring unknown parameters. |
| A malformed ID in a URL is a `404`, the same as an unknown one. | Either way no such patient exists. A client handles one case. | A `422` for a badly formed ID. |
| A note accepts `text` as another name for `content`. A timestamp with no offset is read as UTC. It can't be in the future or before 1900. | The brief calls the body "timestamp and text content". Being liberal in what the API accepts costs nothing here. | Rejecting `text` and a timestamp with no offset, which fails clients that follow the brief's wording. |
| `/patients/` is a `404`, not a redirect to `/patients`. | A redirect names the API's own host and port, which the proxy hides from the browser. | FastAPI's default slash redirect. |
| A write flushes, reloads the row, then commits. A write that loses a race with a delete is a `404`. | The flush takes a row lock, so a concurrent delete waits and the reload can't miss. Without this order, a delete landing mid-request returned a `500`. | Commit first and reload after, which leaves a gap for the delete. |

### Summary

| Decision | Reason | Rejected |
|---|---|---|
| The summary's facts are rendered by code. Only the narrative paragraph can come from a language model. | Name, age, blood type and allergies must be exact, so a model never writes them. The response says which writer produced the narrative. | Asking a model for the whole summary. |
| The model is optional and off by default. Without `ANTHROPIC_API_KEY`, a template writes the narrative. If the model fails, the template is the fallback. | `docker compose up` works with no key. Every error the vendor's SDK can raise becomes the fallback, and a test raises each one. | Requiring a key to run the project. |
| The model receives the notes, age, conditions and allergies. It receives no identifier fields: no name, birth date, record number or contact details. | The model gets the minimum the task needs, and a test asserts that no identifier field is sent. Note text goes as written, so a name typed into a note would still reach the model. Real data needs de-identified notes or a vendor agreement first. | Sending the whole patient record. |
| The model call runs inside the `GET`, on `claude-opus-5-5` at low effort, with a 20 second timeout and one retry. Nothing is cached on the server. | It is the simplest design, and the eval's 48 of 48 baseline is on this model. Two things are not settled: a smaller model is untested, which the eval exists to answer, and no measurement backs the timeout, beyond 20 seconds with one retry staying under the proxy's 60. In production the call moves to a background job, and the result is cached under a hash of the model's input, the model and the prompt version. | Guessing at a cheaper model with no eval run to support it. |
| The summary releases its database connection before it calls the model. | A model call can take many seconds. Holding a pooled connection for that long starves other requests. | Keeping the session open across the call. |
| The summary narrative has an eval: 16 synthetic charts, four code checks, and a judge that is a different model from the writer. | It is the one output a model writes. The eval is a regression guard for any change to the prompt, the model or its inputs, and it measures the template too. | Trusting a prompt because it looked right on one chart. |
| Dates in the summary use the reader's time zone, sent as `tz`. | The summary then agrees with the note list beside it. A note written at 7 PM in Chicago is the next day in UTC. | Formatting in UTC, which shows a different date from the notes. |

### Logs and errors

| Decision | Reason | Rejected |
|---|---|---|
| Request logs are structured JSON with a request ID. They leave out the query string and all bodies. The nginx proxy logs page paths without the query string, and no API calls. | A search puts a patient's name in the query string of both the API call and the page URL, and that must not reach the logs. CI sends a search and fails if the term appears in any log. | Uvicorn's and nginx's default access logs, which record the full URL. |
| The database engine hides statement parameters in error messages. | A failed query's error would otherwise print its values, which are patient data, into the log. A test covers it. | SQLAlchemy's default, which includes them. |
| The logging middleware handles unexpected errors. | The `500` then carries the request ID header and is logged once. A FastAPI exception handler runs outside the middleware and misses both. | A catch-all `@app.exception_handler(Exception)`. |

### Seed and tests

| Decision | Reason | Rejected |
|---|---|---|
| The seed runs in the container's start script and does nothing when patients exist. | It is safe on every start and with several workers. A fixed random seed gives the same people each time, with dates set relative to the day it runs. | Seeding in FastAPI's startup hook, which runs once per worker. |
| Tests run against a real Postgres, never SQLite. | The schema uses arrays, a generated column and a trigram index. A different engine would prove nothing about them. | An in-memory SQLite database. |

## Frontend

### State, routing and data

| Decision | Reason | Rejected |
|---|---|---|
| TanStack Query holds server state. The URL holds list state. There is no client state store. | Every piece of state here is either on the server or in the address bar. A filtered list is a link you can share, and **Back** works. The cost: a search term also lands in the browser's history, which matters on a shared workstation. Keeping `q` out of the URL is the change to make if that outweighs shareable links. | Redux or Zustand, which would copy server data into a second cache. |
| TanStack Router. | The list state lives in the URL, and this router validates and types search parameters with a schema. A malformed link falls back to defaults. It also splits each route into its own chunk. | React Router, where search parameters are untyped strings. |
| Hovering over a patient link preloads the page's code, never the record. | A record read that nobody asked for becomes a logged access once there is an audit trail. | Preloading the data on hover, the router's default with a loader. |
| Search is debounced by 300 ms, cancels the in-flight request, and keeps the previous rows on screen. | Typing stays instant, a slow response can't overwrite a newer one, and the list never blanks. This is the "non-blocking search" requirement. | Filtering in the browser, which needs every patient loaded. |
| Pagination is done by the server, 20 rows a page, with no list virtualization. The backend half of this is under "API behavior". | The page never holds more than 20 rows at any table size, so there is nothing to virtualize. The name sort and the search have indexes. The other sorts scan the table, which is fine at this size. At 100,000 rows each would need an index. | Loading everything and virtualizing the rows. |
| One fetch client, and one `ApiError` type with a `code`. A lint rule bans `fetch` everywhere else. | Every request gets the same handling for errors, offline and cancellation. Callers branch on a code, not on message text. | Calling `fetch` from components. |
| Loading, failed and empty are three separate states on every list. | "The list didn't load" and "there are no patients" are different facts, and only one of them should offer **Try again**. | `data ?? []`, which shows a failed load as an empty list. |

### Forms

| Decision | Reason | Rejected |
|---|---|---|
| react-hook-form with zod. Server validation errors are set on the field that caused them. | The person sees the server's answer next to the input, not in a generic alert. A network failure keeps what they typed. | Showing only a toast on a failed save. |
| Selects use the Base UI select. Dates use the browser's date input. | A typed birth date is faster than paging a calendar back 60 years, and the native control is each platform's accessible picker. | A calendar popover for every date. |
| A form with unsaved changes asks before you leave it, whether by a link, **Cancel**, **Back** or closing the tab. Note text is never kept in browser storage. | Typed clinical information must never be lost without a warning. Storing it in the browser would leave patient data on a shared workstation. | Leaving on any click. |

### Interface and tooling

| Decision | Reason | Rejected |
|---|---|---|
| shadcn/ui on Base UI, with Tailwind and Phosphor icons. | The components are accessible and their source lives in this repo, so they can be restyled without fighting a library. | MUI or Ant Design, which bring their own look and a heavier bundle. |
| The sidebar holds the sections and saved views. The header holds the breadcrumb trail and the main action. | Each navigation item appears once. The breadcrumb says where the page sits and links upward. | The same links in both the header and the sidebar. |
| The frontend has one import direction, enforced by lint: the shell and routes import from features, and features import from shared code, never the reverse. | Shared code that reaches into a feature is the first thing that tangles as an app grows. A lint rule fails the build. A convention doesn't. | A convention in a README. |
| TypeScript 5.9, not 7. | The OpenAPI type generator depends on the TypeScript 5 compiler API. | TypeScript 7, the Vite template's default. |

## Product

| Decision | Reason |
|---|---|
| The patient page opens with an identity band: name, record number, status, age, birth date, blood type, and allergies in the alert color. | It works like a hospital wristband. Allergies stay in view above every section. |
| The dashboard leads with critical patients, longest-unseen first, not with totals. | Staff open the app to learn who needs attention, and the critical patient nobody has seen in the longest time is the likeliest to need a call. |
| Status is always a word, never a color alone. Only the Critical badge is filled. | It reads without color vision. In a list where most patients are Active, filled Active badges would outweigh the few that need attention. |
| The patient page shows only the summary's narrative, not its overview sentence. | The overview repeats the identity band directly above it. The API still returns both. |
| The typeface is Atkinson Hyperlegible. | It is drawn so that `0` and `O`, and `1` and `l`, differ. Staff read record numbers and dates all day. |
| Avatars are initials on a tint taken from the name. There are no photos. | The app stores no photo, so showing one would be decoration. Red, teal and violet are left out because they mean status. |
