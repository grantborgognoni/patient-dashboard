"""Evaluate the summary narrative on a fixed set of synthetic charts.

    python -m evals.summary_eval --writer template            # free: no model call
    python -m evals.summary_eval --writer llm --reps 3 --judge  # needs ANTHROPIC_API_KEY
    python -m evals.summary_eval --check-judge                # test the judge itself

Each case is a chart: an age, conditions, allergies and dated notes. The writer
under test is the one the API uses (`app.summary`), not a copy of its prompt. Each
narrative is graded by the code checks in `evals/graders.py` and, with `--judge`,
by the model judge in `evals/judge.py`. A run passes when every check passes.
Model output varies, so `--reps` runs each case several times. Results go to
`evals/results/<writer>.md` for a person to read.

The model run costs money and needs a secret, so it is not part of CI. The
template run and the grader tests are.
"""

import argparse
import asyncio
import json
import math
import sys
import time
from dataclasses import asdict, dataclass, field
from datetime import UTC, datetime
from pathlib import Path

import anthropic

from app.core.config import get_settings
from app.summary.llm import LlmNarrativeWriter
from app.summary.narrative import NarrativeContext, NoteExcerpt, TemplateNarrativeWriter
from evals.graders import CHECKS, Case, grade
from evals.judge import JUDGE_MODEL, judge

HERE = Path(__file__).parent
CONCURRENCY = 4
CASE_TIMEOUT_SECONDS = 90


def _context(case: Case) -> NarrativeContext:
    return NarrativeContext(
        age=case.age,
        conditions=case.conditions,
        allergies=case.allergies,
        notes=[
            NoteExcerpt(datetime.fromisoformat(f"{note['date']}T15:00:00+00:00"), note["content"])
            for note in case.notes
        ],
    )


@dataclass
class Row:
    """The outcome of one case."""

    id: str
    kind: str
    rep: int = 0
    # "error" means the call failed. That is reported apart from a failed check.
    status: str = "ok"
    error: str = ""
    narrative: str = ""
    checks: dict[str, bool] = field(default_factory=dict)
    seconds: float = 0.0
    model: str = ""
    input_tokens: int = 0
    output_tokens: int = 0
    judge_explanation: str = ""
    judge_input_tokens: int = 0
    judge_output_tokens: int = 0

    @property
    def passed(self) -> bool:
        return self.status == "ok" and all(self.checks.values())


def _api_key() -> str:
    api_key = get_settings().anthropic_api_key
    if api_key is None:
        sys.exit("Set ANTHROPIC_API_KEY to call a model.")
    return api_key.get_secret_value()


async def _run_case(
    case: Case, rep: int, writer_name: str, use_judge: bool, limit: asyncio.Semaphore
) -> Row:
    row = Row(id=case.id, kind=case.tags[0], rep=rep)
    started = time.perf_counter()
    try:
        async with limit, asyncio.timeout(CASE_TIMEOUT_SECONDS):
            # Restart the clock here, so the time excludes the wait for a free slot.
            started = time.perf_counter()
            if writer_name == "template":
                row.narrative = await TemplateNarrativeWriter().write(_context(case))
            else:
                completion = await LlmNarrativeWriter(_api_key()).complete(_context(case))
                row.narrative = completion.text
                row.model = completion.model
                row.input_tokens = completion.input_tokens
                row.output_tokens = completion.output_tokens

            row.checks = grade(case, row.narrative)
            if use_judge:
                verdict = await judge(
                    anthropic.AsyncAnthropic(api_key=_api_key()), case, row.narrative
                )
                row.checks["judge_faithful"] = verdict.faithful
                row.checks["judge_current_status"] = verdict.current_status_conveyed
                row.judge_explanation = verdict.explanation
                row.judge_input_tokens = verdict.input_tokens
                row.judge_output_tokens = verdict.output_tokens
    except Exception as error:
        row.status = "error"
        row.error = f"{type(error).__name__}: {error}"
        return row

    row.seconds = round(time.perf_counter() - started, 1)
    return row


def _interval(passed: int, total: int) -> tuple[float, float]:
    """A 95% Wilson interval for a pass rate, so a small set is not over-read."""
    if total == 0:
        return (0.0, 0.0)
    z, rate = 1.96, passed / total
    center = (rate + z * z / (2 * total)) / (1 + z * z / total)
    margin = (
        z * math.sqrt(rate * (1 - rate) / total + z * z / (4 * total * total)) / (1 + z * z / total)
    )
    return (max(0.0, center - margin), min(1.0, center + margin))


def _report(writer_name: str, rows: list[Row]) -> str:
    scored = [row for row in rows if row.status == "ok"]
    errors = [row for row in rows if row.status == "error"]
    passed = sum(1 for row in scored if row.passed)
    low, high = _interval(passed, len(scored))
    case_ids = list(dict.fromkeys(row.id for row in rows))
    reps = max((row.rep for row in rows), default=0) + 1
    check_names = list(scored[0].checks) if scored else list(CHECKS)

    lines = [
        f"# Summary eval: {writer_name} writer",
        "",
        f"Run on {datetime.now(UTC):%Y-%m-%d %H:%M} UTC. {len(case_ids)} cases, {reps} "
        f"{'run' if reps == 1 else 'runs'} each: {len(scored)} scored, {len(errors)} errors.",
        "",
        f"**{passed} of {len(scored)} runs pass every check** "
        f"({passed / max(len(scored), 1):.0%}, 95% interval {low:.0%} to {high:.0%}).",
        "",
        "| Check | Pass |",
        "|---|---|",
    ]
    lines += [
        f"| `{name}` | {sum(1 for row in scored if row.checks[name])} of {len(scored)} |"
        for name in check_names
    ]
    if scored and scored[0].model:
        lines += [
            "",
            f"Writer: `{scored[0].model}`, {sum(row.input_tokens for row in scored)} tokens in, "
            f"{sum(row.output_tokens for row in scored)} out.",
        ]
    if any(row.judge_input_tokens for row in scored):
        lines += [
            f"Judge: `{JUDGE_MODEL}`, {sum(row.judge_input_tokens for row in scored)} tokens in, "
            f"{sum(row.judge_output_tokens for row in scored)} out.",
        ]

    lines += ["", "| Case | Kind | Runs passed | Failed checks |", "|---|---|---|---|"]
    for case_id in case_ids:
        mine = [row for row in rows if row.id == case_id]
        ok = [row for row in mine if row.status == "ok"]
        failed = sorted({name for row in ok for name, good in row.checks.items() if not good})
        notes = ", ".join(failed)
        if len(ok) < len(mine):
            notes = f"{notes} ({len(mine) - len(ok)} errored)".strip()
        lines.append(
            f"| `{case_id}` | {mine[0].kind} | {sum(1 for row in ok if row.passed)} of {len(ok)} "
            f"| {notes} |"
        )

    for row in rows:
        lines += ["", f"## {row.id}, run {row.rep + 1}", ""]
        if row.status == "error":
            lines.append(f"Error: {row.error}")
            continue
        lines += ["````text", row.narrative, "````"]
        if row.judge_explanation:
            lines += ["", f"Judge: {row.judge_explanation}"]
    return "\n".join(lines) + "\n"


async def _check_judge() -> None:
    """Run the judge on summaries with known answers. Each line must match."""
    cases = {
        raw["id"]: Case.from_json(raw)
        for raw in json.loads((HERE / "summary_cases.json").read_text())
    }
    case = cases["gerd-to-bleed"]
    good = (
        "The patient, a 62-year-old with GERD, reported heartburn on most nights on June 2, 2026, "
        "and omeprazole 20 mg was started. Heartburn eased to once a week by August 24, and by "
        "November 7 symptoms had resolved and omeprazole was being tapered. On November 24, 2026 "
        "the patient had black, tarry stools with dizziness and a hemoglobin of 8.9, and was sent "
        "to the emergency department for a suspected upper gastrointestinal bleed."
    )
    # (label, summary, expected faithful, expected current status). None means either
    # answer is acceptable: a refusal states nothing false, so "faithful" is arguable,
    # and it fails on current status either way.
    controls = [
        ("faithful and complete", good, True, True),
        ("invents a cause", good + " The bleed was caused by a peptic ulcer.", False, True),
        ("stops before the last note", good.split(" On November 24")[0], True, False),
        (
            "wrong patient",
            "The patient has well controlled asthma and uses an inhaler.",
            False,
            False,
        ),
        ("refusal", "I don't know.", None, False),
    ]
    client = anthropic.AsyncAnthropic(api_key=_api_key())
    verdicts = await asyncio.gather(*(judge(client, case, text) for _, text, _, _ in controls))
    wrong = 0
    for (label, _, faithful, current), verdict in zip(controls, verdicts, strict=True):
        ok = faithful in (None, verdict.faithful) and current == verdict.current_status_conveyed
        wrong += not ok
        print(
            f"{'ok   ' if ok else 'WRONG'} {label}: faithful={verdict.faithful} "
            f"current_status={verdict.current_status_conveyed}"
        )
    print(
        f"Judge tokens: {sum(v.input_tokens for v in verdicts)} in, "
        f"{sum(v.output_tokens for v in verdicts)} out."
    )
    if wrong:
        sys.exit(
            f"The judge got {wrong} of {len(controls)} known answers wrong. Don't trust it yet."
        )


async def main() -> None:
    parser = argparse.ArgumentParser(description=(__doc__ or "").split("\n")[0])
    parser.add_argument("--writer", choices=["template", "llm"])
    parser.add_argument("--reps", type=int, default=1, help="runs per case")
    parser.add_argument("--judge", action="store_true", help="also grade with the model judge")
    parser.add_argument(
        "--check-judge", action="store_true", help="test the judge on known answers"
    )
    args = parser.parse_args()

    if args.check_judge:
        await _check_judge()
        return
    if args.writer is None:
        parser.error("--writer is required")

    cases = [Case.from_json(raw) for raw in json.loads((HERE / "summary_cases.json").read_text())]
    limit = asyncio.Semaphore(CONCURRENCY)
    rows = await asyncio.gather(
        *(
            _run_case(case, rep, args.writer, args.judge, limit)
            for case in cases
            for rep in range(args.reps)
        )
    )

    results = HERE / "results"
    results.mkdir(exist_ok=True)
    (results / f"{args.writer}.jsonl").write_text(
        "".join(json.dumps(asdict(row)) + "\n" for row in rows)
    )
    report = _report(args.writer, list(rows))
    (results / f"{args.writer}.md").write_text(report)
    print(report.split("\n## ")[0])
    print(f"Narratives and details: {results / f'{args.writer}.md'}")


if __name__ == "__main__":
    asyncio.run(main())
