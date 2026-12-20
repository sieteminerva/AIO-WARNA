# AIO-WARNA — Project Outline & Technical Flow

> **Rule:** READ-ONLY for agents unless explicitly instructed. Gives big-picture context without reading raw source files.

## Objective

- **Goal:** Distribute and run the WARNA harness — a zero-dependency SDD and multi-agent workflow (rules, budgets, rituals, sub-agent definitions) for any workspace.
- **Scope:** Template (`AGENTS.md`, `.guidance/`, `scripts/` → routed to `.tools/scripts/`), installer CLI (`bin/warna.mjs`), sub-agent definitions (`.github/agents/`), VS Code extension (`ext/`).

## How Objective Is Achieved (Technical Flow)

- **Entry:** `npx aio-warna init` or `node bin/warna.mjs init`; per-session rituals via `node .tools/scripts/session.mjs start|cp|lint|review|end`.
- **Core Flow:** `.guidance/manifest.json` (fallback `warna.manifest.json`) drives limits, dimensions, and zones; `session.mjs` reads state files and prints checkpoints; `catalogue.mjs` compiles per-module READMEs into `.docs/catalogue.json`.
- **Output:** A consumer workspace with rendered governance files plus CLI rituals; bounded state lives in `.guidance/project/*`.
- **Key Guardrails:** Only the allowlist in `bin/warna.mjs` is distributed; `docs/` and `.archives/` are read-only; line budgets from manifest limits are enforced by `lint`.

## Module Outline

| Module / Area   | Role                             | Entry / Key File                             |
| --------------- | -------------------------------- | -------------------------------------------- |
| Installer CLI   | Scaffold template to target      | `bin/warna.mjs`                              |
| Session rituals | start / cp / lint / review / end | `.tools/scripts/session.mjs`                 |
| Catalogue       | Compile README index             | `.tools/scripts/catalogue.mjs`               |
| Review engine   | Static audit rules               | `.tools/scripts/lib/review.mjs`              |
| Sub-agents      | VS Code custom agents            | `.github/agents/*.agent.md`                  |
| Templates       | Distributed harness files        | `AGENTS.md`, `.guidance/`, `.tools/scripts/` |
