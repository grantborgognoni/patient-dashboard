---
name: review
description: Review a finished change with independent reviewers before it is committed. Runs three reviewers in parallel, each in a fresh context with one lens, then verifies every finding before fixing it. Use before a commit or a pull request, or when asked to review.
---

# Review a change

The author of a change is the worst person to review it: they read what they meant, not what they wrote. This skill gets three readings that don't share the author's context, then makes each finding prove itself.

## 1. Check the basics first

Run `make check`. Don't spend reviewers on a change that doesn't pass its own checks.

## 2. Run the reviewers in parallel

Start all three in one message so they run at the same time. Each is defined in `.claude/agents/`. Give each the diff range (`git diff main...HEAD`, or the uncommitted changes) and nothing about what you think is right or wrong. A reviewer who is told the conclusion returns it confirmed.

| Reviewer | Lens | Skip it when |
|---|---|---|
| `requirements-auditor` | Does the build do what `docs/requirements.md` says, checked against the running API? | The change touches no behavior a requirement describes. |
| `defect-hunter` | Wrong behavior on real inputs, patient data reaching a log or a prompt, rule violations. | Never skip it. |
| `interface-critic` | The running interface: alignment, states, keyboard use, phone width, both themes. | The change has no visible effect. |

All three are read-only. They report. They don't edit.

## 3. Verify each finding before you fix it

A reviewer's report is a list of claims, not a list of facts. For each finding:

1. **Reproduce it.** Send the request, run the query, or write the failing test. A finding marked "inferred" needs this most.
2. **If it doesn't reproduce, drop it** and say so in your summary. Don't fix a bug that isn't there.
3. **If it reproduces, write the test first**, watch it fail, then fix it. The `develop` skill has the steps.
4. **If it is a judgment call**, such as strictness against leniency, decide, and record the decision in `docs/decisions.md`.

## 4. Report

List what each reviewer found, what you reproduced, what you fixed, and what you dropped and why. Separate what you observed from what you infer. End with one verdict: **Ready**, **Ready after the fixes above**, or **Needs rework**.
