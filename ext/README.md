# AIO-WARNA VS Code Extension

Native VS Code sidebar for a WARNA workspace. Thin GUI over the harness's own CLI and state files.

## Purpose

Show governance health, live tasks, and write-scope claims from `.guidance/project/*`, and run the
CLI rituals (`start`, `cp`, `lint`, `review`, `end`) without duplicating any harness logic.

## Entry & Contract

- **Entry:** `src/extension.js` — activates on workspace open, wires providers, status bar, watcher.
- **Core contract:** `src/core.js` is pure Node (no `vscode` import) and mirrors `.tools/scripts/session.mjs`
  manifest resolution (`.guidance/manifest.json` → `warna.manifest.json` → defaults).
- **CLI boundary:** rituals run via `node <workspace>/.tools/scripts/session.mjs <door>`; `Integrate` runs
  `node <installer> init <folder>` (installer resolved from `aioWarna.installerPath`, the repo
  checkout `bin/warna.mjs`, the bundled `ext/bin/warna.mjs`, or `node_modules/aio-warna`).
- **Integration entry points:** `aioWarna.integrate` (Setup view, Commands view) and
  `aioWarna.addIntegration` — _"Add WARNA integration to project..."_ — contributed to
  `file/newFile` (File > New File... quick pick) and `explorer/context` (right-click a folder).
  VS Code has no contribution point for top-level File menubar items, so `file/newFile` is the
  closest File-menu surface an extension can reach.
- **Zero dependencies:** no build step, no `node_modules`, CommonJS only.
- **Click-to-open:** state rows carry a `vscode.open` command pointing at their source file
  (`Rules` → `AGENTS_RULES.md`, budget rows → `STATUS.md`/`PLAN.md`, `PLAN`/`STATUS` → their file,
  `Active claims` → `REGISTRY.md`). Because a row with a command expands only on its twistie,
  clicking the label opens the file and the twistie still expands the group.

## Develop (F5 loop)

The extension is zero-build CommonJS: there is no compile step, only a syntax gate and an
Extension Host reload.

- **Launch:** open the repo root, press `F5` (`WARNA: Run Extension` in `.vscode/launch.json`).
  It checks `src/*.js` first, then starts an Extension Development Host with the repo root open
  and `--extensionDevelopmentPath=<repo>/ext`.
- **Apply edits:** changes to `ext/src/*.js` only load after the dev host reloads — run
  `Developer: Reload Window` (or stop and press `F5` again). No watch-build exists.
- **Live data:** `aioWarna.autoWatch` refreshes the views when `.guidance/**`, `AGENTS.md`, or
  `warna.manifest.json` change — that is the only "watch" in the loop.
- **Gate:** `Ctrl+Shift+B` runs `warna: check ext` (`npm --prefix ext run check`);
  `warna: verify repo` runs `node bin/warna.mjs verify`.

## Packaged seed (no npm publish needed)

The extension ships its own installer and template, so `Integrate WARNA` works from a `.vsix` on any
machine without publishing `aio-warna`:

- `bin/sync-ext.mjs` mirrors `bin/warna.mjs` → `ext/bin/warna.mjs` and `template/` → `ext/template/`.
  Both copies are generated and git-ignored — never edit them, edit the sources.
- `vscode:prepublish` runs that mirror on every `npx @vscode/vsce package`, so a VSIX can never ship
  a stale template. `node bin/warna.mjs verify` fails when `ext/` drifts from the sources.
- `resolveInstaller()` prefers a repo checkout, then the bundled copy, so a dev host (F5) and an
  installed VSIX both resolve an installer without extra configuration.
- Repackage: `node bin/sync-ext.mjs && cd ext && npx @vscode/vsce package --no-dependencies`; then
  install the new `.vsix` and run `Developer: Reload Window`.

## UI anatomy (VS Code extension GUI defaults)

| Layer               | Where                                                           | What it does                                                                                                                                                                                                                                                                                                        |
| ------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contribution points | `ext/package.json` → `contributes`                              | Declarative UI: `viewsContainers` (activity bar icon), `views` (list of collapsible sections), `commands`, `menus` (`view/title`, `view/item/context`, `commandPalette`), `configuration` (settings schema), `viewsWelcome` (empty-state markdown)                                                                  |
| Data provider       | `ext/src/views.js`                                              | `TreeDataProvider`: `getTreeItem(node)` returns a `TreeItem`, `getChildren(node)` returns children, `onDidChangeTreeData` fires to repaint. `TreeItem` fields: `label`, `description`, `iconPath` (`ThemeIcon`/codicon or file), `tooltip`, `collapsibleState`, `command`, `contextValue` (matched by `menus.when`) |
| View instance       | `ext/src/extension.js`                                          | `window.createTreeView(id, { treeDataProvider })` gives `view.title`, `view.description`, `view.message`, `view.badge`                                                                                                                                                                                              |
| Visibility          | `contributes.views[].when` + `setContext`                       | Context keys hide/show a whole section (`aioWarna.footprint != ready` hides **Setup** once integrated)                                                                                                                                                                                                              |
| Status bar          | `window.createStatusBarItem`                                    | Compact text + codicon (`$(shield)`), `command` on click                                                                                                                                                                                                                                                            |
| Events              | `workspace.createFileSystemWatcher`, `onDidChangeConfiguration` | Drive refreshes; dispose everything via `context.subscriptions`                                                                                                                                                                                                                                                     |

Default container flow: one activity-bar container holds the views top-to-bottom; each view is its own
collapsible section with its own title-bar buttons; actions that do not belong to a specific section
go into their own section (here **Setup**) rather than being repeated in every view. While the
workspace is not integrated (`aioWarna.footprint != ready`), **Commands** is hidden and **Setup**
renders `viewsWelcome` markdown — one info line plus a single `Integrate WARNA` link — so the
sidebar shows only that action.

Icon rules (activity bar): square viewBox SVG, **monochrome — `fill`/`stroke` must use `currentColor`**
so VS Code tints it for light/dark themes (`media/warna.svg`, derived from the brand logo geometry).
The accent square keeps its identity with `fill-opacity="0.6"` on `currentColor` (use 50–80%), never
a fixed `#ef4e3e`/grayscale hex — those stay fixed across themes and break hover/active tinting. Keep
any full-color brand artwork for non-tinted surfaces only
— note the Marketplace icon itself must be a 128×128 **PNG**, not SVG. ThemeIcon codicons need no
file at all.

Official references: Custom Views API (`contributes.views`, `TreeDataProvider`, `TreeView.badge`),
`contributes.viewsWelcome`, `contributes.menus`, `contributes.configuration`, and `setContext`.
