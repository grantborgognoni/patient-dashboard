---
name: review
description: Review a finished change with independent reviewers before it is committed. Runs three reviewers in parallel, each in a fresh context with one lens, then verifies every finding before fixing it. Use before a commit or a pull request, or when asked to review.
---

# Review a change

Three reviewers read the change without the author's context. Nothing they report is fixed until it reproduces.

## 1. Check the basics first

Run `make check`.

## 2. Run the reviewers in parallel

Start all three in one message so they run at the same time. Each is defined in `.claude/agents/`. Give each the diff range (`git diff main...HEAD`, or the uncommitted changes) and no opinion about the change.

| Reviewer | Lens | Skip it when |
|---|---|---|
| `requirements-auditor` | Does the build do what `docs/requirements.md` says, checked against the running API? | The change touches no behavior a requirement describes. |
| `defect-hunter` | Wrong behavior on real inputs, patient data reaching a log or a prompt, rule violations. | Never skip it. |
| `interface-critic` | The running interface: alignment, states, keyboard use, phone width, both themes. | The change has no visible effect. |

None of them edits a file. The auditor may create records through the API, and deletes what it creates.

## 3. Verify each finding before you fix it

For each finding:

1. **Reproduce it.** Send the request, run the query, or write the failing test. A finding marked "inferred" needs this most.
2. **If it doesn't reproduce, drop it** and say so in your summary.
3. **If it reproduces, write the test first**, watch it fail, then fix it.
4. **If it is a judgment call**, such as strictness against leniency, decide, and record the decision in `docs/decisions.md`.

## 4. Report

List what each reviewer found, what reproduced, what you fixed, and what you dropped and why. Separate what you observed from what you infer.
