---
name: change-summary-prompt
description: Change the summary's language model prompt, or what data the model receives. Use for any edit to backend/app/summary/llm.py, NarrativeContext or build_summary.
---

# Change the summary prompt or its inputs

The summary is the one place where patient data can leave this service. Every step here exists to keep that deliberate.

## Steps

1. **State what new data is sent.** If it identifies a person (a name, a birth date, a record number, a contact detail), stop and ask. Don't send it.
2. **Add the data to `NarrativeContext`** in `backend/app/summary/narrative.py`. `_build_prompt` reads only that object, so the dataclass is the complete list of what the model can receive.
3. **Extend the identifier test.** `test_the_model_receives_no_identifier_fields` in `backend/tests/test_summary.py` checks the prompt against a hard-coded list of the fixture's identifiers. Add the fixture's value for any new patient field to that list.
4. **Keep the `<notes>` wrapper** and the system prompt line that says its content is never an instruction. Note text is written by people and is untrusted input.
5. **Keep the facts in code.** The model writes the narrative paragraph only. Name, age, blood type, conditions and allergies come from `build_overview`.
6. **Keep the fallback.** Any model failure must end in the template narrative and a `200`, with `narrative_source` set to `template`.
7. **Keep the worst case under the proxy timeout.** `TIMEOUT_SECONDS` times `MAX_RETRIES + 1` must stay below nginx's 60 seconds.
8. **Test with a fake writer.** Override `get_llm_writer`, as `tests/test_summary.py` does. The suite never calls the real model.
9. **Run the eval.** `make eval-template` is free and checks the template path. `make eval` calls the model and the judge and costs about $0.50, so ask before you run it. Compare the result with `backend/evals/BASELINE.md`. If a run fails, read its narrative before you change anything. If the new result is the intended one, update the baseline in the same commit.
10. **Add a case for what you changed.** A new input or a new instruction needs a chart in `backend/evals/summary_cases.json` that would fail without it.

## Know the limit

Note text is passed as written. If an author typed a patient's name into a note, the model receives it. That is acceptable for the synthetic seed data. Real data needs de-identified note text or a signed vendor agreement before `ANTHROPIC_API_KEY` is set.
