# Project Plan & Queue (Max 60 Lines)

> **Rule:** Anchor for stages and queue. Update only when promoting tasks, changing status, or shifting stages.

## Stages

1. WARNA integration — repo aligned, manifest + tokens live
2. Core CLI JSON contracts — `lint`/`cp`/`end` emit `--json`
3. VS Code extension MVP — `ext/` footprint, views, badge, commands

## Active (Max 3 Items, ≤ 2 Lines Each)

- [x] `ext-mvp` scaffold `ext/` (footprint + `integrate`, 3 views, status bar/badge, watcher) → `ext/`

## Next

- [ ] `ext-proof` run Extension Development Host, verify tree/status/badge/watcher + `integrate` → `ext/README.md`
- [ ] `warna-json` add `--json` to `lint`, `cp`, `end` in `.tools/scripts/session.mjs` → `.tools/scripts/session.mjs`
