# AIO-WARNA VS Code Extension

Native VS Code sidebar for a WARNA workspace. Thin GUI over the harness's own CLI and state files.

## Purpose

Show governance health, live tasks, and write-scope claims from `.guidance/project/*`, and run the
CLI rituals (`start`, `cp`, `lint`, `review`, `end`) without duplicating any harness logic.

## Entry & Contract

- **Entry:** `src/extension.js` — activates on workspace open, wires providers, status bar, watcher.
- **Core contract:** `src/core.js` is pure Node (no `vscode` import) and mirrors `scripts/session.mjs`
  manifest resolution (`.guidance/manifest.json` → `warna.manifest.json` → defaults).
- **CLI boundary:** rituals run via `node <workspace>/scripts/session.mjs <door>`; `Integrate` runs
  `node <installer>/bin/warna.mjs init <folder>` (installer resolved from `aioWarna.installerPath`,
  sibling repo layout, or `node_modules/aio-warna`).
- **Zero dependencies:** no build step, no `node_modules`, CommonJS only.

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
go into their own section (here **Setup**) rather than being repeated in every view.

Icon rules (activity bar): square viewBox SVG, **monochrome — `fill`/`stroke` must use `currentColor`**
so VS Code tints it for light/dark themes (`media/warna.svg`, derived from the brand logo geometry).
The accent square keeps its identity with `fill-opacity="0.6"` on `currentColor` (use 50–80%), never
a fixed `#ef4e3e`/grayscale hex — those stay fixed across themes and break hover/active tinting. Keep the colored brand version (`media/favicon.svg`) for non-tinted surfaces
— note the Marketplace icon itself must be a 128×128 **PNG**, not SVG. ThemeIcon codicons need no
file at all.

Official references: Custom Views API (`contributes.views`, `TreeDataProvider`, `TreeView.badge`),
`contributes.viewsWelcome`, `contributes.menus`, `contributes.configuration`, and `setContext`.
