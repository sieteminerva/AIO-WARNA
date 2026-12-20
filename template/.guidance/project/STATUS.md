# Session Logbook (Max {{STATUS_MAX_LINES}} Lines)

> **Rule:** Max {{STATUS_MAX_CARDS}} cards, ≤ {{STATUS_MAX_CARD_LINES}} lines/card + 1 pointer. Report cards first; open linked `TASK.md` only after user picks.

### 1. WARNA setup — pending

WARNA is scaffolded but not yet aligned to this codebase: check `.tools/scripts/session.mjs`, `.tools/scripts/catalogue.mjs`, and `.guidance/manifest.json` against the real folders, tell the user what does not fit, then set `setup.status` to `integrated`.
→ `.guidance/manifest.json`

### 2. <Card title> — <active|next|blocked>

<Concise factual state + what is proven + exact next step.>
→ `<path/to/file>`

### 3. <Card title> — <active|next|blocked>

<Concise factual state + what is proven + exact next step.>
→ `<path/to/file>`

## Map

| Need                   | File                            |
| ---------------------- | ------------------------------- |
| Project outline & flow | `.guidance/project/README.md`   |
| Plan & queue           | `.guidance/project/PLAN.md`     |
| Claims & edit rules    | `.guidance/project/REGISTRY.md` |
| Agent rules            | `.guidance/AGENT_RULES.md`      |
