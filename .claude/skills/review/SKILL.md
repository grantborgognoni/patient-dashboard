---
name: review
description: Review a diff in this repo against its rules. Use before a commit or a pull request, or when asked to review a change. Covers the API contract, patient-data handling, validation, query states, migrations and tests.
---

# Review a change

Review the current diff (`git diff main...HEAD`, or the staged and unstaged changes if there is no branch). Read `CLAUDE.md` first: its numbered rules are the standard.

Report only what you verified in the code. For each finding give the file and line, what goes wrong, and a concrete input that triggers it. Separate what you observed from what you infer. If a section has no findings, say so in one line.

## 1. Patient data

This is the section that matters most. A mistake here is the costly kind.

- Does any new log line include a request body, a query string, a name, a birth date, or note text?
- Does any error response include an exception message or a database error?
- Does the model prompt in `backend/app/summary/llm.py` receive anything beyond `NarrativeContext`?
- Can a note or a patient be reached through another patient's URL? Check that queries filter by both IDs.

## 2. The API contract

- If a route or a Pydantic schema changed, were `openapi.json` and `frontend/src/api/schema.ts` regenerated in the same change?
- Does a new error case use the envelope and a specific `ErrorCode`?
- Is the status code right? `201` with `Location` on create, `204` on delete, `404` for a missing resource, `422` for invalid input.
- Does a list endpoint keep a stable sort with a unique tiebreaker?

## 3. Validation

- Is each new rule enforced by Pydantic? Is the same rule in the zod form schema, so the form answers before the server does?
- Does a rule that must always hold also have a database constraint?
- Does the update schema stay free of defaults?

## 4. Database

- Does every schema change have a migration with a working `downgrade`?
- Is a new query covered by an index, or is it small enough not to need one? Say which.
- Would the migration lock a large table? Flag `ALTER TABLE` that rewrites the table.

## 5. Frontend states

- Does every new query render pending, error and empty as three separate states?
- Does every mutation invalidate the queries it affects?
- Does a failed save keep what the person typed and say what happened?
- Is there any `fetch` call outside `src/api/client.ts`, or any hand-written API type?

## 6. Accessibility and layout

- Does each new control have a label or an accessible name, and a visible focus state?
- Is any meaning carried by color alone?
- Does the layout hold at a 400 px wide screen without sideways scrolling?

## 7. Tests

- Is there a test for the new behavior, at the level where the bug would show?
- For a bug fix: does a test fail without the fix?
- Do the tests check the error path as well as the success path?

## Output

End with one of three verdicts: **Ready**, **Ready after the fixes above**, or **Needs rework**, and one sentence that says why.
