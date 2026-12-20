/**
 * AIO-WARNA extension core — pure Node helpers (no `vscode` import).
 *
 * Reads the same single source of truth as `.tools/scripts/session.mjs`: the manifest
 * (`.guidance/manifest.json` → `warna.manifest.json` → defaults) and the state files
 * under the project directory. No caching: every call reads from disk.
 */
const { execFile } = require("node:child_process");
const { existsSync, readFileSync, readdirSync, statSync } = require("node:fs");
const { join } = require("node:path");

const MANIFEST_FILES = [".guidance/manifest.json", "warna.manifest.json"];
const FOOTPRINTS = [".guidance", "AGENTS.md", "warna.manifest.json", ".tools/scripts/session.mjs"];
const DEFAULT_SCRIPTS_DIR = ".tools/scripts";

/** Mirrors DEFAULT_MANIFEST.governance.limits in `.tools/scripts/session.mjs`. */
const DEFAULT_LIMITS = {
  statusMaxLines: 45,
  statusMaxCards: 3,
  statusMaxCardLines: 4,
  planMaxLines: 60,
  planMaxActiveItems: 3,
  planMaxItemLines: 2,
  taskMaxLines: 50,
  memoryMaxLines: 12,
  checkpointLines: 3,
};

const readText = (path) => {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return "";
  }
};

const countLines = (text) => (text ? text.split(/\r?\n/).length : 0);

/**
 * Classify a workspace folder.
 * @returns {{kind: "ready"|"partial"|"absent", folder: string|null, manifestPath: string|null}}
 */
function detect(folder) {
  if (!folder) return { kind: "absent", folder: null, manifestPath: null };
  const manifestPath = MANIFEST_FILES.map((rel) => join(folder, rel)).find((full) => existsSync(full));
  if (manifestPath) return { kind: "ready", folder, manifestPath };
  const partial = FOOTPRINTS.some((rel) => existsSync(join(folder, rel)));
  return { kind: partial ? "partial" : "absent", folder, manifestPath: null };
}

/** Loads the manifest and resolves the state-file paths it declares. */
function loadManifest(folder) {
  const found = detect(folder);
  if (found.kind !== "ready") return { ...found, manifest: null, limits: DEFAULT_LIMITS, paths: null };

  let raw;
  try {
    raw = JSON.parse(readText(found.manifestPath));
  } catch (error) {
    return {
      ...found,
      kind: "partial",
      manifest: null,
      limits: DEFAULT_LIMITS,
      paths: null,
      error: String(error.message ?? error),
    };
  }

  const governance = raw.governance ?? {};
  const guidanceDir = join(folder, governance.guidanceDir ?? ".guidance");
  const projectDir = join(folder, governance.projectDir ?? ".guidance/project");
  return {
    ...found,
    manifest: raw,
    limits: { ...DEFAULT_LIMITS, ...(governance.limits ?? {}) },
    paths: {
      status: join(projectDir, "STATUS.md"),
      plan: join(projectDir, "PLAN.md"),
      registry: join(folder, governance.boardFile ?? ".guidance/project/REGISTRY.md"),
      readme: join(folder, governance.readmeDoc ?? ".guidance/project/README.md"),
      rules: join(guidanceDir, "AGENTS_RULES.md"),
      mandatory: join(guidanceDir, "mandatory"),
      scripts: join(folder, governance.scriptsDir ?? DEFAULT_SCRIPTS_DIR),
    },
  };
}

/** Task checkboxes from PLAN.md (`- [ ]` / `- [x]`). */
function parsePlan(path) {
  const items = [];
  for (const line of readText(path).split(/\r?\n/)) {
    const match = /^\s*[-*]\s+\[([ xX])\]\s+(.+?)\s*$/.exec(line);
    if (!match) continue;
    items.push({ text: match[2].replace(/\s*→\s*`?([^`]+)`?\s*$/, " → $1"), done: match[1].toLowerCase() === "x" });
  }
  return { items, pending: items.filter((item) => !item.done).length, done: items.filter((item) => item.done).length };
}

/** Logbook cards from STATUS.md (`### N. title — state`). */
function parseStatus(path) {
  const cards = [];
  for (const line of readText(path).split(/\r?\n/)) {
    const match = /^###\s+(?:\d+[.)]\s*)?(.+?)\s*$/.exec(line);
    if (!match) continue;
    const [title, state = ""] = match[1].split(/\s+—\s+|\s+-\s+/);
    cards.push({ title: title.trim(), state: state.trim() });
  }
  return { cards };
}

/** Claim rows from REGISTRY.md (`## Live claims` table, skipping header/idle placeholders). */
function parseClaims(path) {
  const text = readText(path);
  if (!text) return [];
  const start = text.indexOf("## Live claims");
  const body = start === -1 ? text : text.slice(start);
  const rows = [];
  for (const raw of body.split(/\r?\n/)) {
    if (!/^\s*\|/.test(raw)) continue;
    const cells = raw
      .trim()
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((cell) => cell.trim());
    if (cells.length < 6) continue;
    if (/^-+$/.test(cells[0]) || /^agent\s*\/\s*session$/i.test(cells[0])) continue;
    if (/^—$/.test(cells[0]) && /idle/i.test(cells[5])) continue;
    const [agent, dimension, task, scope, updated, state] = cells;
    rows.push({ agent, dimension, task, scope, updated, state, active: /active/i.test(state) });
  }
  return rows;
}

/** Counts rule bullets across AGENTS_RULES.md and mandatory/*.md. */
function countRules(paths) {
  if (!paths) return { count: 0, docs: 0 };
  const files = [];
  if (existsSync(paths.rules)) files.push(paths.rules);
  if (existsSync(paths.mandatory)) {
    for (const name of readdirSync(paths.mandatory)) {
      if (name.endsWith(".md")) files.push(join(paths.mandatory, name));
    }
  }
  let count = 0;
  for (const file of files) {
    const inFence = { value: false };
    for (const line of readText(file).split(/\r?\n/)) {
      if (/^\s*(```|~~~)/.test(line)) {
        inFence.value = !inFence.value;
        continue;
      }
      if (!inFence.value && /^\s*(?:[-*]|\d+[.)])\s+\S/.test(line)) count++;
    }
  }
  return { count, docs: files.length };
}

/** Line/card budget health for the bounded project files. */
function budgets(paths, limits) {
  if (!paths) return [];
  const rows = [];
  const push = (name, file, max) => {
    if (!existsSync(file)) return;
    const lines = countLines(readText(file));
    rows.push({ name, file, lines, max, over: max > 0 && lines > max });
  };
  push("STATUS", paths.status, limits.statusMaxLines);
  push("PLAN", paths.plan, limits.planMaxLines);
  return rows;
}

/** Runs a workspace script with Node and resolves `{ code, stdout, stderr }`. */
function runCli(folder, script, args = [], options = {}) {
  const scriptPath = join(folder, options.scriptsDir ?? DEFAULT_SCRIPTS_DIR, script);
  return new Promise((resolve) => {
    if (!existsSync(scriptPath)) {
      resolve({ code: 1, stdout: "", stderr: `Script not found: ${scriptPath}` });
      return;
    }
    execFile(
      process.execPath,
      [scriptPath, ...args],
      { cwd: folder, timeout: options.timeout ?? 180000, maxBuffer: 8 * 1024 * 1024 },
      (error, stdout, stderr) => {
        const code = error ? (typeof error.code === "number" ? error.code : 1) : 0;
        resolve({ code, stdout: String(stdout ?? ""), stderr: String(stderr ?? error?.message ?? "") });
      },
    );
  });
}

/** Runs the installer `init` door against the folder. */
function runInit(installerPath, folder) {
  return new Promise((resolve) => {
    if (!installerPath || !existsSync(installerPath)) {
      resolve({ code: 1, stdout: "", stderr: `Installer not found: ${installerPath ?? "(unresolved)"}` });
      return;
    }
    execFile(
      process.execPath,
      [installerPath, "init", folder],
      { cwd: folder, timeout: 180000, maxBuffer: 8 * 1024 * 1024 },
      (error, stdout, stderr) => {
        const code = error ? (typeof error.code === "number" ? error.code : 1) : 0;
        resolve({ code, stdout: String(stdout ?? ""), stderr: String(stderr ?? error?.message ?? "") });
      },
    );
  });
}

/**
 * Everything the views need for one workspace folder, read fresh from disk.
 * @returns {{kind: string, folder: string|null, manifestPath?: string|null, state?: object, message?: string}}
 */
function loadState(folder) {
  const base = loadManifest(folder);
  if (base.kind !== "ready") {
    const message =
      base.kind === "partial"
        ? "WARNA files found, but no valid manifest (.guidance/manifest.json or warna.manifest.json)."
        : "WARNA not detected in this workspace.";
    return { kind: base.kind, folder, manifestPath: base.manifestPath, message };
  }
  const plan = parsePlan(base.paths.plan);
  const status = parseStatus(base.paths.status);
  const claims = parseClaims(base.paths.registry);
  const rules = countRules(base.paths);
  const budget = budgets(base.paths, base.limits);
  const activeClaims = claims.filter((row) => row.active).length;
  return {
    kind: "ready",
    folder,
    manifestPath: base.manifestPath,
    limits: base.limits,
    paths: base.paths,
    state: { plan, status, claims, rules, budget, activeClaims, overBudget: budget.filter((row) => row.over).length },
  };
}

module.exports = {
  DEFAULT_LIMITS,
  MANIFEST_FILES,
  detect,
  loadManifest,
  loadState,
  parsePlan,
  parseStatus,
  parseClaims,
  countRules,
  budgets,
  runCli,
  runInit,
};
