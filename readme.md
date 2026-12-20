# WARNA

### **W**orkflow **A**rchitecture for **R**outing **N**ative **A**gents

> _Workspace-Agnostic Rules for Navigating Agents — deterministic work agreements, rituals, and navigation for agents._

WARNA is a lightweight, zero-dependency Spec-Driven Development (SDD) and multi-agent orchestration
harness for monorepos and multi-project codebases. It treats the file system as the single source of
truth and moves procedural rituals — bootstrapping, budgeting, catalogue compilation, handoff — out of
the model and into deterministic Node.js `.mjs` scripts.

**Full reference:** [`warna.md`](./warna.md)

---

## Install

WARNA is a zero-dependency harness. Three ways to put it in a project:

| Channel           | Command                                                                                          | Notes                                                                          |
| ----------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| **Package (npx)** | `npx aio-warna init .`                                                                           | No clone, no aio-kit. Writes only the template allowlist.                      |
| **Manual clone**  | `git clone https://github.com/sieteminerva/AIO-WARNA.git && node AIO-WARNA/bin/warna.mjs init .` | Same installer, run from the clone.                                            |
| **aio-kit**       | `aio` scaffolder                                                                                 | Reads `warna.manifest.json`, resolves `{{TOKEN}}`, routes folders by manifest. |

Useful flags: `--name <project>`, `--force` (backup first, see `.guidance/.backup/`), `--dry`,
`--json`. Template integrity: `node bin/warna.mjs verify`.

## VS Code extension

The repo ships a native sidebar extension in `ext/` — zero dependencies, no build step, CommonJS
only. It is a thin GUI over the harness: it reads the same manifest and state files
(`.guidance/project/*`) and runs the same CLI rituals (`start`, `cp`, `lint`, `review`, `end`), so
it never re-implements governance logic. See [`ext/README.md`](./ext/README.md) for the contract.

**What you get:** an **AIO WARNA** activity-bar container with:

| View                    | Shows                                                                  |
| ----------------------- | ---------------------------------------------------------------------- |
| **Rules & Governance**  | Footprint state, manifest name, budgets, rules/review/mandatory docs    |
| **Tasks**               | `PLAN.md` queue and `STATUS.md` logbook cards                          |
| **Claims**              | Live write-scope rows from `REGISTRY.md`                               |
| **Commands**            | Play buttons for `start` · `cp` · `lint` · `review` · `end` · `refresh` |
| **Setup**               | Shown when WARNA is not integrated — a single **Integrate WARNA** link  |

Rows click-open their source file, an **Integrate WARNA** command scaffolds the template into a
workspace (also exposed as _Add WARNA integration to project…_ in the Explorer context menu),
and `aioWarna.strictReviewGate` blocks `end` while `review` reports findings.

### Install from a VSIX (recommended)

```bash
npm run build                                                    # → ext/aio-warna-ext-*.vsix
code --install-extension ext/aio-warna-ext-*.vsix                # or: Extensions → ⋯ → Install from VSIX...
```

Then reload the window (`Developer: Reload Window`). The VSIX is self-contained: `vscode:prepublish`
mirrors `bin/warna.mjs` and `template/` into `ext/bin/` + `ext/template/` (git-ignored), so
**Integrate WARNA** works on a machine without the `aio-warna` npm package. After editing `ext/`,
repackage with `npm run build` and reinstall the new VSIX.

### Run from source (Extension Development Host)

```bash
npm run open        # or: open the repo root and press F5 (WARNA: Run Extension)
```

Both start an Extension Development Host with the repo root open and
`--extensionDevelopmentPath=ext`. Source edits load after `Developer: Reload Window`; the syntax gate
is `npm --prefix ext run check` (`warna: check ext`).

## Review

`node .tools/scripts/session.mjs review [--json]` audits the files a change touches — diff churn, file
and block bloat, universal hygiene/security patterns, read-only zone violations, and (opt-in)
project gates from `manifest.gates`. Read-only by default; `--json` emits one document with
`door: "review"` for wrappers such as aio-kit. `session.mjs end` blocks while review has errors
or an unacknowledged human sign-off path.

---

## Why

| Problem                                              | WARNA's answer                                             |
| ---------------------------------------------------- | ---------------------------------------------------------- |
| Context obesity — agents scan blindly before writing | `AGENTS.md` router + bounded reads via `session.mjs start` |
| Cross-agent friction — write-scope collisions        | `REGISTRY.md` claim board with TTL                         |
| Spec drift — contracts fall out of sync              | `README.md` per module → compiled `.docs/catalogue.json`   |
| Ritual overhead on small tasks                       | Micro-Scope Mode (1–2 files)                               |

## Core pillars

- **Progressive disclosure** — `AGENTS.md` routes to `.guidance/` only for the active scope.
- **Role lock** — `Discusser` · `Conceptor` · `Executor` · `Reviewer` · `Orchestrator`: no premature execution; delegation runs brief → edit → review.
- **Bounded state** — `STATUS.md`, `PLAN.md`, `TASK.md`, `/memories/` all carry hard line budgets.
- **TTL scope registry** — write scope claimed before the first edit, released on handoff.
- **Atomic specs** — one `README.md` per module, compiled to `.docs/catalogue.json`.
- **Deterministic rituals** — `start` · `cp` · `lint` · `end`, all zero-dependency.

## CLI rituals

All scripts are dependency-free ES modules driven by `.guidance/manifest.json`:

| Command                                     | Purpose                                                                   |
| ------------------------------------------- | ------------------------------------------------------------------------- |
| `node .tools/scripts/session.mjs start`     | STEP 0: tree, recent commits, logbook cards, live claims, budget warnings |
| `node .tools/scripts/session.mjs cp`        | CP-3 checkpoint: `CHANGED` / `PROVED` / `NEXT` pointer block              |
| `node .tools/scripts/session.mjs lint`      | Budget and read-only zone gate                                            |
| `node .tools/scripts/session.mjs end`       | Pre-compact handoff: cleanup, commit, claim release, report               |
| `node .tools/scripts/catalogue.mjs`         | Dry run: catalogue size and drift                                         |
| `node .tools/scripts/catalogue.mjs --apply` | Compile `.docs/catalogue.json`                                            |
| `node .tools/scripts/catalogue.mjs --check` | Exit `1` when the catalogue is stale                                      |

## Layout

```txt
template/                 # Distributable template — the only thing `init` copies
  AGENTS.md               # Root router: roles, dimensions, zone locks, cleanup
  .guidance/
    AGENTS_RULES.md       # Operational contract (budgets, claims, handoff)
    mandatory/            # Baseline engineering conventions
    project/              # Stateful skeletons (STATUS, PLAN, REGISTRY, README)
  .github/agents/         # VS Code sub-agent definitions (executor · explore · reviewer)
  scripts/                # session.mjs (ritual runner) · catalogue.mjs · lib/review.mjs (seed → routed to .tools/scripts/)
  warna.manifest.json     # Default manifest seed
  warna.md                # Reference guide
bin/warna.mjs             # Installer/CLI (reads template/, renders {{TOKEN}})
ext/                      # Native VS Code extension (zero-dependency, CommonJS) — see ext/README.md
bin/sync-ext.mjs          # Mirrors bin/warna.mjs + template/ into ext/ (git-ignored) for packaging
AGENTS.md                 # Live WARNA workspace at repo root (dogfood)
.guidance/                # Live workspace state (manifest.json = integrated)
.tools/scripts/           # Live workspace copy — `verify` checks drift vs template/scripts/
.github/agents/           # Live workspace copy — `verify` checks drift vs template/
readme.md                 # Repo docs (never distributed)
package.json              # npm package (`files`: ["template"])
```

## Status

Reference implementation in progress. See `.guidance/project/STATUS.md` for the current logbook and
`warna.md` for the full architecture, zone governance, and generator (`aio-kit`) documentation.
