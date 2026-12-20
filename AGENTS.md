> **STEP 0 (Mandatory):** Run `node .tools/scripts/session.mjs start`. Read **only** `.guidance/project/STATUS.md` (≤ 45 lines) and `.guidance/project/README.md` (read-only).
> If `start` reports **SETUP pending**, tell the user first that WARNA is not fully integrated (session/catalogue/manifest may not match the real codebase) before any other work.
> Do **not** scan directories or open `docs/`, `.archives/`, or other dimensions unless explicitly needed.
> Claim your write scope in `.guidance/project/REGISTRY.md` **before** editing; overlapping an active scope = stop and ask.

# AGENTS.md — AIO-WARNA (WARNA Root)

## 1. Role Lock (Match User Intent)

- **Discusser:** Discussion/sketching/opinions only. Answer with facts and trade-offs. **Zero** file edits, **zero** execution plans, **no** _"do you want me to start?"_ at the end.
- **Conceptor:** High-level architecture, module flow, and function outlines only. **No** implementation code or unrequested file edits.
- **Executor:** Implement/fix/refactor only when asked. State a 2–3 line plan, claim scope, run gates, and leave a `3`-line `CP-3` block.
- **Reviewer:** Adversarial, efficiency-focused audit after `Executor`, before `session.mjs end`. **Read-only** — run `session.mjs review`, report the four axes (`COMPLEXITY`, `MEMORY`, `EDGE_CASES`, `CONVENTIONS`) plus `VERDICT` as defined in `.guidance/mandatory/REVIEW.md`; never fix code while reviewing.
- **Orchestrator (delegation):** when reading cost is high, the main agent stays Discusser/Conceptor and delegates execution to an **Executor** sub-agent via a `TASK.md` brief; the sub-agent works only inside that brief (`.guidance/AGENTS_RULES.md` §1b).

## 2. Dimension Routes (Strict — No Raw Doc Dumps)

Stay inside your active dimension. This table maps **dimensions to their router file only**—never dump raw docs, notes, or ad-hoc links here. Do not add rows without explicit instruction.

| Dimension         | Paths                                           | Router                       |
| ----------------- | ----------------------------------------------- | ---------------------------- |
| Guidance          | `.guidance/**`                                  | `AGENTS.md`                  |
| Rituals & Scripts | `.tools/scripts/**`, `bin/**`                   | `.tools/scripts/session.mjs` |
| Agents            | `.github/agents/**`                             | `.github/agents/`            |
| Extension         | `ext/**`                                        | `ext/README.md`              |
| Source            | `src/**`, `app/**`, `packages/**`, `project/**` | `AGENTS.md`                  |

## 3. Hard Zone & Note Rules

- **`docs/` & `.archives/`:** **STRICT READ-ONLY** for agents. Never create new `.md` files in `docs/` when asked to _"catatkan"_, _"bukukan"_, or _"dokumentasikan"_.
- **`.temp/`:** Script/session logs and ephemeral outputs only. Never store permanent notes or specs here.
- **Direct Note Targets:** Session/progress → `.guidance/project/STATUS.md` | Queue/stage → `.guidance/project/PLAN.md` | Scope lock → `.guidance/project/REGISTRY.md` | Case spec → local `TASK.md` (≤ 50 lines, delete when done).
- **`/memories/`:** Pointer-only + last 3 `CP-3` blocks (≤ 12 lines). **Never** copy `STATUS.md` or rules into `/memories/`.

## 4. Mandatory Cleanup & Pre-Compact

- **Cleanup Before Wrap-Up / Handoff:** Delete finished `TASK.md` files, clear obsolete `.temp/` scratch logs, release your claim row in `.guidance/project/REGISTRY.md`, prune `/memories/` to ≤ 12 lines, and verify no stray `.md` files exist in `docs/` or `.archives/`.
- **Review Before Handoff:** Run `node .tools/scripts/session.mjs review` and record a `VERDICT` before `end`. `end` blocks while review has `error`s or a human sign-off path is unacknowledged; escalate design, architecture, and public-contract decisions per `.guidance/mandatory/REVIEW.md`.
- **Pre-Compact Thresholds:** Wrap batch at **~60k**; run cleanup + `node .tools/scripts/session.mjs end` + signal compact at **~80k**; hard stop at **~100k**.
- **Language:** Reply matching the user's language (Indonesian/English); write all repo code, comments, JSDoc, and docs in **English**.
