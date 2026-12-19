/**
 * WARNA CLI commands exposed to the VS Code UI.
 *
 * Every ritual spawns the workspace's own `scripts/session.mjs` — the extension never
 * re-implements harness logic. `end` honours `aioWarna.strictReviewGate` by running
 * `review --json` first and refusing when it reports errors or warnings.
 */
const vscode = require("vscode");
const { existsSync } = require("node:fs");
const { join, resolve } = require("node:path");
const { loadManifest, runCli, runInit } = require("./core");

/**
 * Resolves the installer `bin/warna.mjs`: explicit setting → sibling repo layout → node_modules.
 * @param {string} folder
 * @returns {string|null}
 */
function resolveInstaller(folder) {
  const configured = vscode.workspace.getConfiguration("aioWarna").get("installerPath", "");
  const candidates = [
    configured,
    resolve(__dirname, "..", "..", "bin", "warna.mjs"),
    folder ? join(folder, "node_modules", "aio-warna", "bin", "warna.mjs") : "",
  ].filter(Boolean);
  return candidates.find((candidate) => existsSync(candidate)) ?? null;
}

/** Runs a session door and reports its output. */
async function runRitual(door, folder, output, refresh) {
  if (!folder) {
    vscode.window.showWarningMessage("WARNA: open a workspace folder first.");
    return;
  }
  const base = loadManifest(folder);
  if (base.kind !== "ready") {
    vscode.window.showWarningMessage("WARNA: workspace is not integrated — run Integrate WARNA first.");
    return;
  }
  const scriptsDir = "scripts";

  if (door === "end" && vscode.workspace.getConfiguration("aioWarna").get("strictReviewGate", true)) {
    const review = await runCli(folder, "session.mjs", ["review", "--json"], { scriptsDir });
    let summary = null;
    try {
      summary = JSON.parse(review.stdout).summary;
    } catch {
      /* not JSON: fall through to the exit code check */
    }
    const blocked = summary ? summary.errors > 0 || summary.warnings > 0 : review.code !== 0;
    if (blocked) {
      output.appendLine(`[end] blocked by strictReviewGate — review reported: ${review.stdout.trim()}`);
      output.show(true);
      vscode.window.showWarningMessage(
        "WARNA: End blocked — review has findings. Fix them or disable aioWarna.strictReviewGate.",
      );
      return;
    }
  }

  output.appendLine(`\n$ node scripts/session.mjs ${door}`);
  const result = await runCli(folder, "session.mjs", [door], { scriptsDir });
  if (result.stdout) output.append(result.stdout);
  if (result.stderr) output.append(result.stderr);
  output.show(true);
  if (result.code !== 0) {
    vscode.window.showErrorMessage(`WARNA: ${door} exited with code ${result.code}.`);
  }
  if (refresh) await refresh();
}

/** Wires every command; returns disposables. */
function registerCommands({ getFolder, output, refresh }) {
  const run = (door) => () => runRitual(door, getFolder(), output, refresh);
  const integrate = async () => {
    const folder = getFolder();
    if (!folder) {
      vscode.window.showWarningMessage("WARNA: open a workspace folder first.");
      return;
    }
    const installer = resolveInstaller(folder);
    if (!installer) {
      vscode.window.showErrorMessage(
        "WARNA: installer not found. Set aioWarna.installerPath to bin/warna.mjs or install aio-warna in this workspace.",
      );
      return;
    }
    output.appendLine(`\n$ node ${installer} init ${folder}`);
    const result = await runInit(installer, folder);
    if (result.stdout) output.append(result.stdout);
    if (result.stderr) output.append(result.stderr);
    output.show(true);
    if (result.code !== 0) {
      vscode.window.showErrorMessage(`WARNA: init exited with code ${result.code}.`);
    } else {
      vscode.window.showInformationMessage(
        "WARNA: template scaffolded. Align the manifest, then set setup.status to integrated.",
      );
    }
    await refresh();
  };

  return [
    vscode.commands.registerCommand("aioWarna.start", run("start")),
    vscode.commands.registerCommand("aioWarna.cp", run("cp")),
    vscode.commands.registerCommand("aioWarna.lint", run("lint")),
    vscode.commands.registerCommand("aioWarna.review", run("review")),
    vscode.commands.registerCommand("aioWarna.end", run("end")),
    vscode.commands.registerCommand("aioWarna.refresh", () => refresh()),
    vscode.commands.registerCommand("aioWarna.integrate", integrate),
  ];
}

module.exports = { registerCommands, resolveInstaller };
