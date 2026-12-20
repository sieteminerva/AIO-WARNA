#!/usr/bin/env node
/**
 * WARNA — EXTENSION SEED SYNC
 *
 * The VS Code extension in `ext/` must be able to scaffold a workspace on its own: a user who
 * installs the `.vsix` has no repo checkout, no `node_modules/aio-warna`, and no npm publish to
 * fall back on. So the distributable seed (`bin/warna.mjs` + `template/`) is mirrored into
 * `ext/` right before packaging.
 *
 * Source of truth stays `bin/warna.mjs` and `template/`; the copies under `ext/` are generated
 * and git-ignored. `vsce` runs this through the extension's `vscode:prepublish` script, and
 * `node bin/warna.mjs verify` fails when the mirror is stale.
 *
 * Usage:
 *   node bin/sync-ext.mjs            copy the seed into ext/ (destructive: stale files removed)
 *   node bin/sync-ext.mjs --check    exit 1 when ext/ holds an outdated copy; missing copy is ok
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..");
const EXT = join(ROOT, "ext");

/** Repo-relative source → destination pairs that the extension ships. */
const MIRRORS = [
  { from: "bin/warna.mjs", to: "ext/bin/warna.mjs" },
  { from: "template", to: "ext/template" },
];

const SKIP = new Set(["node_modules", ".git"]);
const asJson = process.argv.includes("--json");
const checkOnly = process.argv.includes("--check");

/** Every file under `dir`, absolute, sorted. */
function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out.sort();
}

/** Absolute file list for one mirror source (file or directory). */
function filesOf(abs) {
  return statSync(abs).isDirectory() ? walk(abs) : [abs];
}

/** Destination files paired with the source they should match. A file source maps 1:1 onto `to`. */
function pairsOf(mirror) {
  const from = join(ROOT, mirror.from);
  const to = join(ROOT, mirror.to);
  if (!statSync(from).isDirectory()) return [{ src: from, dest: to }];
  return filesOf(from).map((file) => ({ src: file, dest: join(to, relative(from, file)) }));
}

function sync() {
  const written = [];
  for (const mirror of MIRRORS) {
    const to = join(ROOT, mirror.to);
    rmSync(to, { recursive: true, force: true });
    for (const { src, dest } of pairsOf(mirror)) {
      mkdirSync(dirname(dest), { recursive: true });
      copyFileSync(src, dest);
      written.push(relative(ROOT, dest).replace(/\\/g, "/"));
    }
  }
  return written;
}

function check() {
  const drift = [];
  let present = 0;
  for (const mirror of MIRRORS) {
    const to = join(ROOT, mirror.to);
    if (!existsSync(to)) continue; // never synced: dev runs fall back to the repo seed
    present++;
    const expected = new Map(pairsOf(mirror).map(({ src, dest }) => [dest, src]));
    const actual = filesOf(to);
    for (const file of actual) {
      if (!expected.has(file)) drift.push(`stale: ${relative(ROOT, file).replace(/\\/g, "/")}`);
    }
    for (const [dest, src] of expected) {
      if (!existsSync(dest)) drift.push(`missing: ${relative(ROOT, dest).replace(/\\/g, "/")}`);
      else if (readFileSync(dest, "utf8") !== readFileSync(src, "utf8")) {
        drift.push(`drift: ${relative(ROOT, dest).replace(/\\/g, "/")}`);
      }
    }
  }
  return { ok: drift.length === 0, synced: present > 0, drift };
}

if (checkOnly) {
  const result = check();
  if (asJson) process.stdout.write(`${JSON.stringify({ door: "warna.sync-ext", ...result }, null, 2)}\n`);
  else if (result.ok)
    console.log(result.synced ? "✓ ext seed matches bin/ + template/" : "✓ ext seed not synced (dev falls back to repo)");
  else {
    for (const line of result.drift) console.error(`✖ ${line}`);
    console.error("✖ ext seed is stale — run: node bin/sync-ext.mjs");
  }
  process.exit(result.ok ? 0 : 1);
}

const written = sync();
if (asJson) process.stdout.write(`${JSON.stringify({ door: "warna.sync-ext", written }, null, 2)}\n`);
else console.log(`✓ synced ${written.length} file(s) into ext/ (bin/warna.mjs + template/)`);
