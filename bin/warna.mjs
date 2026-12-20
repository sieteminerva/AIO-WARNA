#!/usr/bin/env node
/**
 * WARNA — STANDALONE INSTALLER / CLI
 *
 * Scaffolds this repository's WARNA template into any project without aio-kit. The distributable
 * template lives under `template/` — repo-only files (`README.md`, `package.json`, `bin/`, `dev/`,
 * `ext/`, `.gitignore`, `.archives/`, ...) never enter it, so the repo can dogfood WARNA at its root
 * while staying a single source of truth.
 *
 * Usage:
 *   npx aio-warna init [target] [--name <project>] [--force] [--dry] [--json]
 *   npx aio-warna verify [--json]
 *   npx aio-warna --help
 *
 * The routing, placeholder set, stateful files, and conflict rules mirror
 * `aio-kit`'s `CreateWarna`, so both installers produce the same workspace.
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..");
const TEMPLATE = join(ROOT, "template");
const STAMP = new Date().toISOString().replace(/[:.]/g, "-");
const BACKUP_DIR = ".guidance/.backup";

/** Template-relative paths that are distributable. Everything else is repo-only. */
const ALLOW = [
  /^AGENTS\.md$/,
  /^warna\.md$/,
  /^warna\.manifest\.json$/,
  /^\.guidance\//,
  /^scripts\//,
  /^\.github\/agents\//,
];

/** Template file → manifest `governance` key holding its exact destination. */
const FILE_ROUTES = { "warna.md": "warnaDoc", "warna.manifest.json": "manifestFile" };

/** Template top-level folder → manifest `governance` key holding its destination. */
const DIR_ROUTES = { scripts: "scriptsDir", docs: "docsDir", ".guidance": "guidanceDir" };

const argv = process.argv.slice(2);
const command = argv.find((arg) => !arg.startsWith("--")) ?? "init";
const flag = (name) => argv.includes(name);
const valueOf = (name) => {
  const index = argv.indexOf(name);
  return index === -1 ? undefined : argv[index + 1];
};
const positional = argv.filter((arg, index) => !arg.startsWith("--") && !(index > 0 && argv[index - 1].startsWith("--")));
const targetArg = positional.find((arg) => arg !== command);
const asJson = flag("--json");

const USAGE = `
WARNA installer — zero-dependency, dry-run by default is NOT the default here: init writes.

  node bin/warna.mjs init [target] [--name <project>] [--force] [--dry] [--json]
  node bin/warna.mjs verify [--json]

  init     scaffold the WARNA template into <target> (default: cwd)
  verify   check this repository's template (placeholders, manifest, script syntax)
  --name   project name written into the manifest (default: target folder name)
  --force  overwrite existing files (a backup is written to ${BACKUP_DIR}/<stamp>)
  --dry    print what would be written, touch nothing
  --json   emit one JSON document on stdout
`;

const read = (path) => readFileSync(path, "utf8");
const readJson = (path, fallback) => {
  try {
    return JSON.parse(read(path));
  } catch {
    return fallback;
  }
};
const isDir = (path) => existsSync(path) && statSync(path).isDirectory();

/** Every allowlisted template file, template-relative, using forward slashes. */
function collect(dir = TEMPLATE, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git") continue;
    const full = join(dir, entry.name);
    const rel = relative(TEMPLATE, full).replace(/\\/g, "/");
    if (entry.isDirectory()) collect(full, out);
    else if (ALLOW.some((pattern) => pattern.test(rel))) out.push(rel);
  }
  return out.sort();
}

/** `scripts/x` → `<scriptsDir>/x`, `.guidance/x` → `<guidanceDir>/x`, exact files via FILE_ROUTES. */
function route(rel, governance) {
  const exact = FILE_ROUTES[rel];
  if (exact && governance[exact]) return governance[exact];

  const [head, ...rest] = rel.split("/");
  const key = DIR_ROUTES[head];
  if (!key || !governance[key] || rest.length === 0) return rel;
  return [governance[key], ...rest].join("/");
}

const LIMIT_DEFAULTS = {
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

/** Deep-merges a user manifest over the template defaults (governance, gates, review). */
function merge(defaults, user) {
  return {
    ...defaults,
    ...user,
    governance: {
      ...defaults.governance,
      ...(user.governance ?? {}),
      limits: { ...LIMIT_DEFAULTS, ...(defaults.governance?.limits ?? {}), ...(user.governance?.limits ?? {}) },
    },
    overrideConditions: {
      ...defaults.overrideConditions,
      ...(user.overrideConditions ?? {}),
      alternativePaths: {
        ...(defaults.overrideConditions?.alternativePaths ?? {}),
        ...(user.overrideConditions?.alternativePaths ?? {}),
      },
    },
    gates: { ...(defaults.gates ?? {}), ...(user.gates ?? {}) },
    review: { ...(defaults.review ?? {}), ...(user.review ?? {}) },
    rituals: { ...(defaults.rituals ?? {}), ...(user.rituals ?? {}) },
  };
}

/** Reads the consumer's package.json so the scaffold adopts the real project name. */
function detect(target) {
  const pkg = readJson(join(target, "package.json"), null);
  const name = typeof pkg?.name === "string" && pkg.name.trim() ? pkg.name.trim() : null;
  return { name, source: name ? "package.json" : "folder" };
}

/** Loads the target manifest (or the template seed) and resolves the project name. */
function loadManifest(target, name) {
  const defaults = readJson(join(TEMPLATE, "warna.manifest.json"), {});
  const manifestRel = defaults.governance?.manifestFile ?? ".guidance/manifest.json";
  const existing = readJson(join(target, manifestRel), null);
  const legacy = readJson(join(target, "warna.manifest.json"), null);
  const user = existing ?? legacy ?? {};
  const found = detect(target);
  const merged = merge(defaults, user);

  // `--name` wins, then an existing manifest, then the consumer's package.json, then the folder.
  merged.name = name ?? user.name ?? found.name ?? basename(target);
  merged.setup = user.setup ?? {
    status: "pending",
    project: merged.name,
    source: user.name ? "manifest" : found.source,
    since: new Date().toISOString().slice(0, 10),
  };

  return { manifest: merged, manifestRel, detected: found, fresh: existing === null && legacy === null };
}

/** The placeholder map — identical to `CreateWarna._tokens`. */
function tokens(manifest) {
  const limits = manifest.governance?.limits ?? {};
  const rows = (manifest.dimensions ?? [])
    .map((dimension) => `| ${dimension.name} | \`${dimension.paths.join("`, `")}\` | \`${dimension.router}\` |`)
    .join("\n");
  const value = (key) => String(limits[key] ?? LIMIT_DEFAULTS[key]);
  return {
    "{{PROJECT_NAME}}": manifest.name,
    "{{BOARD_TTL}}": String(manifest.governance?.boardTtl ?? "24h"),
    "{{STATUS_MAX_LINES}}": value("statusMaxLines"),
    "{{STATUS_MAX_CARDS}}": value("statusMaxCards"),
    "{{STATUS_MAX_CARD_LINES}}": value("statusMaxCardLines"),
    "{{PLAN_MAX_LINES}}": value("planMaxLines"),
    "{{PLAN_MAX_ACTIVE}}": value("planMaxActiveItems"),
    "{{PLAN_MAX_ITEM_LINES}}": value("planMaxItemLines"),
    "{{TASK_MAX_LINES}}": value("taskMaxLines"),
    "{{MEMORY_MAX_LINES}}": value("memoryMaxLines"),
    "{{CHECKPOINT_LINES}}": value("checkpointLines"),
    "{{DIMENSION_ROWS}}": rows,
  };
}

const inject = (raw, map) =>
  Object.entries(map).reduce((text, [placeholder, value]) => text.split(placeholder).join(value), raw);

/** Files that must not be overwritten without `--force`. */
function statefulOf(governance) {
  const project = governance.projectDir ?? ".guidance/project";
  return new Set([governance.boardFile, governance.readmeDoc, `${project}/STATUS.md`, `${project}/PLAN.md`].filter(Boolean));
}

/** Target path already occupied? A misplaced alternative also counts as occupied. */
function conflict(target, outRel, manifest) {
  if (existsSync(join(target, outRel))) return { type: "exact", path: outRel };
  for (const alternative of manifest.overrideConditions?.alternativePaths?.[outRel] ?? []) {
    if (existsSync(join(target, alternative))) return { type: "misplaced", path: alternative };
  }
  return null;
}

function init(target, options) {
  const { manifest, manifestRel, detected, fresh } = loadManifest(target, options.name);
  const governance = manifest.governance ?? {};
  const map = tokens(manifest);
  const stateful = statefulOf(governance);
  const plan = [];
  const warnings = [];
  const written = [];
  const kept = [];

  for (const rel of collect()) {
    if (rel === "warna.manifest.json") continue; // rendered separately
    const outRel = route(rel, governance).replace(/\\/g, "/");
    const found = conflict(target, outRel, manifest);

    if (found) {
      const isStateful = stateful.has(outRel);
      if (!options.force && (isStateful || manifest.overrideConditions?.existingWins !== false)) {
        kept.push(outRel);
        if (found.type === "misplaced" && manifest.overrideConditions?.warnOnMisplacedExisting !== false) {
          warnings.push(`${outRel}: existing file at "${found.path}", kept`);
        }
        continue;
      }
    }

    const content = inject(read(join(TEMPLATE, rel)), map);
    plan.push({ rel, outRel, content });
  }

  const manifestContent = `${JSON.stringify(manifest, null, 2)}\n`;
  const manifestExists = existsSync(join(target, manifestRel));
  if (!manifestExists || options.force) {
    plan.push({ rel: "warna.manifest.json", outRel: manifestRel.replace(/\\/g, "/"), content: manifestContent });
  } else {
    kept.push(manifestRel);
  }

  if (options.dry) {
    return {
      target,
      dry: true,
      manifestRel,
      project: manifest.name,
      setup: manifest.setup,
      scriptsDir: governance.scriptsDir ?? ".tools/scripts",
      detected,
      fresh,
      plan: plan.map(({ outRel }) => outRel),
      kept,
      warnings,
      written,
    };
  }

  for (const item of plan) {
    const dest = join(target, item.outRel);
    if (existsSync(dest)) {
      const backup = join(target, BACKUP_DIR, STAMP, item.outRel);
      mkdirSync(dirname(backup), { recursive: true });
      copyFileSync(dest, backup);
    }
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, item.content);
    written.push(item.outRel);
  }

  return {
    target,
    dry: false,
    manifestRel,
    project: manifest.name,
    setup: manifest.setup,
    scriptsDir: governance.scriptsDir ?? ".tools/scripts",
    detected,
    fresh,
    plan: plan.map(({ outRel }) => outRel),
    kept,
    warnings,
    written,
  };
}

/** Template integrity checks — catches a broken seed before it reaches a consumer. */
function verify() {
  const issues = [];
  const required = [
    "AGENTS.md",
    "warna.md",
    "warna.manifest.json",
    ".guidance/AGENTS_RULES.md",
    ".guidance/mandatory/ARCHITECTURE.md",
    ".guidance/mandatory/REVIEW.md",
    ".guidance/project/STATUS.md",
    ".guidance/project/PLAN.md",
    ".guidance/project/REGISTRY.md",
    ".guidance/project/README.md",
    "scripts/session.mjs",
    "scripts/lib/review.mjs",
    "scripts/catalogue.mjs",
    ".github/agents/executor.agent.md",
    ".github/agents/explore.agent.md",
    ".github/agents/reviewer.agent.md",
  ];
  for (const rel of required) {
    if (!existsSync(join(TEMPLATE, rel))) issues.push(`missing template file: template/${rel}`);
  }
  const manifest = readJson(join(TEMPLATE, "warna.manifest.json"), null);
  if (!manifest) issues.push("warna.manifest.json is not valid JSON");
  else if (!manifest.governance) issues.push("warna.manifest.json has no governance block");

  // The repo root dogfoods WARNA: its live scripts must stay identical to the template copies.
  // `.github/agents/*` is intentionally excluded — a consumer/repo may pin its own model stacks.
  // The template seed keeps `template/scripts/`; `governance.scriptsDir` decides where `init` routes it.
  const scriptsDir = manifest?.governance?.scriptsDir ?? ".tools/scripts";
  const mirrored = ["session.mjs", "catalogue.mjs", "lib/review.mjs"];
  for (const rel of mirrored) {
    const copy = join(ROOT, scriptsDir, rel);
    const seed = join(TEMPLATE, "scripts", rel);
    if (existsSync(copy) && existsSync(seed) && read(copy) !== read(seed)) {
      issues.push(`${scriptsDir}/${rel}: drift from template/scripts/${rel}`);
    }
  }
  const known = new Set(Object.keys(tokens(manifest ?? { name: "warna", governance: {} })));
  for (const rel of collect()) {
    if (!rel.endsWith(".md")) continue;
    // Prose may legitimately show `{{TOKEN}}` as an example; only scan renderable text.
    const content = read(join(TEMPLATE, rel))
      .replace(/```[\s\S]*?```/g, "")
      .replace(/`[^`\n]*`/g, "");
    for (const found of content.matchAll(/\{\{[A-Z0-9_]+\}\}/g)) {
      if (!known.has(found[0])) issues.push(`${rel}: unknown placeholder ${found[0]}`);
    }
  }

  const scripts = collect().filter((rel) => rel.endsWith(".mjs"));
  for (const rel of scripts) {
    try {
      execFileSync(process.execPath, ["--check", join(TEMPLATE, rel)], { stdio: "ignore" });
    } catch {
      issues.push(`${rel}: fails node --check`);
    }
  }

  // The extension ships a mirrored seed; a stale mirror would scaffold an outdated workspace.
  if (existsSync(join(ROOT, "ext"))) {
    try {
      execFileSync(process.execPath, [join(HERE, "sync-ext.mjs"), "--check"], { stdio: "ignore" });
    } catch {
      issues.push("ext/ seed is stale — run: node bin/sync-ext.mjs");
    }
  }

  return { ok: issues.length === 0, files: collect().length, scripts: scripts.length, issues };
}

// ── main ────────────────────────────────────────────────────────────────────
if (flag("--help") || command === "help") {
  process.stdout.write(`${USAGE}\n`);
  process.exit(0);
}

if (command === "verify") {
  const result = verify();
  if (asJson) process.stdout.write(`${JSON.stringify({ door: "warna.verify", ...result }, null, 2)}\n`);
  else if (result.ok) console.log(`✓ template ok — ${result.files} file(s), ${result.scripts} script(s)`);
  else {
    for (const issue of result.issues) console.error(`✖ ${issue}`);
    console.error(`✖ ${result.issues.length} template issue(s)`);
  }
  process.exit(result.ok ? 0 : 1);
}

if (command === "init") {
  const target = resolve(targetArg ?? process.cwd());
  try {
    mkdirSync(target, { recursive: true });
    const result = init(target, { name: valueOf("--name"), force: flag("--force"), dry: flag("--dry") });
    if (asJson) process.stdout.write(`${JSON.stringify({ door: "warna.init", ...result }, null, 2)}\n`);
    else {
      for (const path of result.written) console.log(`[WRITE] ${path}`);
      for (const path of result.dry ? result.plan : []) console.log(`[PLAN ] ${path}`);
      for (const path of result.kept) console.log(`[KEEP ] ${path}`);
      for (const warning of result.warnings) console.warn(`[WARN ] ${warning}`);
      console.log(`[NAME ] ${result.project} (from ${result.detected.source})`);
      console.log(
        `[SETUP] ${result.setup?.status ?? "pending"} — align session.mjs, catalogue.mjs and manifest to this codebase, then set setup.status = "integrated"`,
      );
      console.log(
        result.dry
          ? `\n[dry] ${result.plan.length} file(s) would be written to ${result.target}`
          : `\n[WARNA] ${result.written.length} file(s) written to ${result.target}\nNext: node ${result.scriptsDir}/session.mjs start`,
      );
    }
    process.exit(0);
  } catch (error) {
    console.error(`✖ init failed: ${error?.message ?? error}`);
    process.exit(1);
  }
}

console.error(`Unknown command "${command}". Try: init · verify · --help`);
process.exit(2);
