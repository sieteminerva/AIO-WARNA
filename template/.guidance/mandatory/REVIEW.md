# Review Guidance

The `Reviewer` is an adversarial, efficiency-focused auditor. The `review` door supplies the facts;
this file supplies the judgement. Both are required — the script cannot decide whether an algorithm
is acceptable, and a reviewer who did not run the script is guessing.

## Who and when

- **Read-only.** A `Reviewer` never edits source, never claims a write scope, and never fixes what
  it finds. Findings go back to the `Executor`.
- **When:** after `Executor` finishes a batch and the narrowest gate passes, before
  `node .tools/scripts/session.mjs end`.
- **Independence:** a separate session/agent is preferred; self-review is allowed only with this
  checklist and an actual `review` run.

## Required inputs

1. `node .tools/scripts/session.mjs review --json` for the current tree (or the `review` block inside
   `end --json`).
2. The changed files themselves — not the whole repository.

## Audit axes

Report one line per axis. If an axis is clean, say what was checked.

### COMPLEXITY

- Nested iteration over the same collection (`.map`, `.forEach`, `for` inside another loop).
- `includes` / `find` / `filter` inside a loop (O(n²) unless the collection is tiny and fixed).
- Repeated DOM queries, repeated `JSON.parse(JSON.stringify())`, array spread inside a loop.
- Recursion without a depth guard; unbounded retry loops.

### MEMORY

- Caches or `Map`s that grow without eviction.
- String concatenation of large payloads in a loop; full-file buffering where streaming is expected.
- Listeners, timers, observers, or subscriptions created without teardown.
- Copies of large arrays/objects that only serve one read.

### EDGE_CASES

Probe at least: empty / `null` / `undefined`, `0` and negative numbers, very large input, unicode and
emoji, paths with `..`, concurrent writers, `NaN` / `Infinity`, timezone and locale, off-by-one at
list boundaries. State what was run or read; "looks fine" is not a result.

### CONVENTIONS

- Short names (repo preference), no dash-case CSS selectors, nested CSS where possible.
- Read-only zones untouched (`docs/`, `.archives/`); no new `.md` in `docs/`.
- `TASK.md` deleted when finished; claim row released; line budgets respected.
- Repo artifacts in English; chat language matches the user.

## Report format (≤ 15 lines)

```txt
REVIEW <scope> <stamp> — review: <ok|blocked>
COMPLEXITY → <file:symbol> O(n²) @L<line> → <fix>        (or "clean (checked: loops, DOM, clone)")
MEMORY     → <leak/allocation>                            (or "clean (checked: caches, listeners)")
EDGE_CASES → <case> → <observed>                          (or "none found (checked: empty|null|unicode|concurrent)")
CONVENTIONS → <violation>                                 (or "clean (checked: naming, css, zones, budget)")
VERDICT    → APPROVE | APPROVE-WITH-NOTES | CHANGES-REQUIRED | ESCALATE-HUMAN
```

No prose paragraphs in chat. Detail belongs in `TASK.md` or the review JSON.

## Verdict mapping

| Review state                                         | Verdict              |
| ---------------------------------------------------- | -------------------- |
| `errors > 0`, or a project gate `failed` / `timeout` | `CHANGES-REQUIRED`   |
| only `warnings`                                      | `APPROVE-WITH-NOTES` |
| `signoff` paths present and not acknowledged         | `ESCALATE-HUMAN`     |
| no errors, no warnings, no sign-off                  | `APPROVE`            |

`session.mjs end --verdict <VERDICT>` records the verdict; `--signoff <path>` acknowledges a human
sign-off path. `end` stays blocked while errors exist or a sign-off path is unacknowledged.

## AI reviewer vs human sign-off

| The `Reviewer` may accept                               | A human must accept                                                                           |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Mechanical correctness (types, null guards, off-by-one) | Visual design (colour, spacing, motion, hierarchy)                                            |
| Complexity and memory behaviour                         | Core architecture (module boundaries, lifecycle, state model)                                 |
| Testable edge cases                                     | Public contract changes: `exports`/API, CLI flags, `door` JSON schema, `manifest.json` schema |
| Convention and zone compliance                          | Data migrations, dependency additions, credential or network permission                       |
| Defined security patterns and gate status               | Security exceptions (`review.secrets.allow`, `--skip-review`)                                 |

A human-owned decision is not "approved" because the reviewer agrees with it. It is approved when a
human says so; the reviewer only records `ESCALATE-HUMAN` and the required path.
