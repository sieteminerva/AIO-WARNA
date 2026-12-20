# Claim Board & Edit Boundaries

## Edit Permissions

- `STATUS.md`: **Editable** (keep ≤ 45 lines, max 3 cards).
- `PLAN.md`: **Queue/status only** (keep ≤ 60 lines, max 3 active).
- `REGISTRY.md`: **Claim Board table only** — do not alter permissions or add prose here.
- `README.md`, `docs/`, & `.archives/`: **READ-ONLY** unless explicitly instructed.

## Live claims (One Writer Per Write Scope, TTL 24h)

| Agent / Session             | Dimension / Module | Task                                            | Write Scope                                                                                                                                                                                  | Updated    | State |
| --------------------------- | ------------------ | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ----- |
| Copilot / ext-setup-welcome | Extension          | Setup view welcome-only when not integrated     | `ext/package.json`, `ext/src/views.js`, `ext/src/commands.js`, `ext/README.md`                                                                                                               | 2026-12-20 | idle  |
| Copilot / tools-scripts     | Rituals & Scripts  | Move generated scripts path to `.tools/scripts` | `.tools/scripts/**`, `scripts/**`, `bin/**`, `template/**`, manifests, `AGENTS.md`, `.guidance/**`, `.github/agents/**`, `ext/**`, `package.json`, `readme.md`, `warna.md`, `dev/session.md` | 2026-12-20 | idle  |
| Copilot / readme-ext        | Docs               | Document the VS Code extension + install steps in readme.md | `readme.md`, `package.json`, `.guidance/project/REGISTRY.md`                                                                                             | 2026-12-20 | idle   |
