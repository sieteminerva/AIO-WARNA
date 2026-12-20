# Session Logbook (Max 45 Lines)

> **Rule:** Max 3 cards, ≤ 4 lines/card + 1 pointer. Report cards first; open linked `TASK.md` only after user picks.

### 1. WARNA setup — done

Repo aligned to WARNA: `.guidance/manifest.json` has `setup.status: integrated`, dimensions incl. `Agents`, readOnlyZones `docs` + `.archives`, tokens rendered, `.archieves` renamed to `.archives`.
→ `.guidance/manifest.json`

### 2. VS Code extension — active

`ext/` MVP written (zero-dependency CommonJS): `core.js` (footprint/manifest/parsers/CLI), `views.js`, `commands.js`, `extension.js`. F5 loop wired via root `.vscode/launch.json` + `tasks.json`; `npm --prefix ext run check` is the syntax gate. Integration entry: `aioWarna.addIntegration` ("Add WARNA integration to project...") in `file/newFile` + `explorer/context` — VS Code has no top-level File menubar contribution point. Sidebar rows click-open their source file (`vscode.open`), labels drop `.md`. `Integrate` works from a VSIX: `bin/sync-ext.mjs` mirrors `bin/warna.mjs` + `template/` into git-ignored `ext/bin` + `ext/template`, `vscode:prepublish` re-syncs, `warna verify` fails on drift. Node gates pass; runtime proof needs Extension Development Host (manual).
→ `ext/README.md`

### 3. Scripts path — done

Live/generated scripts moved from `scripts/` to `.tools/scripts/` (installer routes `template/scripts/` via `governance.scriptsDir`); manifests, docs, extension defaults and drift check updated; `verify` + `lint` + ext check pass.
→ `.guidance/manifest.json`

## Map

| Need                   | File                            |
| ---------------------- | ------------------------------- |
| Project outline & flow | `.guidance/project/README.md`   |
| Plan & queue           | `.guidance/project/PLAN.md`     |
| Claims & edit rules    | `.guidance/project/REGISTRY.md` |
| Agent rules            | `.guidance/AGENTS_RULES.md`     |
