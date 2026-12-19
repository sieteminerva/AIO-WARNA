/**
 * AIO-WARNA extension entry point.
 *
 * Activation wires the three tree views, status bar, badge, watcher, and commands.
 * All state is re-read from disk by `core.loadState()` on every refresh; the watcher
 * (when `aioWarna.autoWatch` is on) debounces file events into refreshes.
 */
const vscode = require("vscode");
const { loadState } = require("./core");
const { RulesProvider, TasksProvider, ClaimsProvider, SetupProvider, CommandsProvider } = require("./views");
const { registerCommands } = require("./commands");

/** Picks the folder to inspect: first one with a manifest, else the first workspace folder. */
function pickFolder() {
  const folders = vscode.workspace.workspaceFolders ?? [];
  if (folders.length === 0) return null;
  for (const folder of folders) {
    if (loadState(folder.uri.fsPath).kind === "ready") return folder.uri.fsPath;
  }
  return folders[0].uri.fsPath;
}

function activate(context) {
  const output = vscode.window.createOutputChannel("WARNA");
  const rules = new RulesProvider();
  const tasks = new TasksProvider();
  const claims = new ClaimsProvider();
  const setup = new SetupProvider();
  const commands = new CommandsProvider();

  const rulesView = vscode.window.createTreeView("aioWarna.rules", { treeDataProvider: rules });
  const tasksView = vscode.window.createTreeView("aioWarna.tasks", { treeDataProvider: tasks });
  const claimsView = vscode.window.createTreeView("aioWarna.claims", { treeDataProvider: claims });
  const setupView = vscode.window.createTreeView("aioWarna.setup", { treeDataProvider: setup });
  const commandsView = vscode.window.createTreeView("aioWarna.commands", { treeDataProvider: commands });
  const bar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
  bar.command = "aioWarna.refresh";

  let timer = null;
  let last = null;

  const render = (state) => {
    last = state;
    rules.set(state);
    tasks.set(state);
    claims.set(state);
    setup.set(state);
    commands.set(state);
    vscode.commands.executeCommand("setContext", "aioWarna.footprint", state.kind);
    if (state.kind !== "ready") {
      bar.text = state.kind === "partial" ? "$(warning) WARNA: partial" : "$(circle-slash) WARNA: not integrated";
      bar.tooltip = state.message ?? "Run Integrate WARNA";
      bar.show();
      tasksView.badge = undefined;
      return;
    }
    const { plan, rules: ruleStats, overBudget } = state.state;
    bar.text = `$(shield) WARNA: ${plan.pending} tasks | Rules: ${ruleStats.count} | ${overBudget ? "ALERT" : "OK"}`;
    bar.tooltip = `${state.manifestPath}`;
    bar.show();
    tasksView.badge = plan.pending > 0 ? { value: plan.pending, tooltip: `${plan.pending} pending task(s)` } : undefined;
    claimsView.badge =
      state.state.activeClaims > 0
        ? { value: state.state.activeClaims, tooltip: `${state.state.activeClaims} active claim(s)` }
        : undefined;
    rulesView.badge = overBudget > 0 ? { value: overBudget, tooltip: `${overBudget} budget warning(s)` } : undefined;
  };

  const refresh = async () => {
    render(loadState(pickFolder()));
  };

  context.subscriptions.push(
    output,
    rulesView,
    tasksView,
    claimsView,
    setupView,
    commandsView,
    bar,
    ...registerCommands({ getFolder: pickFolder, output, refresh }),
  );

  const scheduleRefresh = () => {
    if (!vscode.workspace.getConfiguration("aioWarna").get("autoWatch", true)) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      refresh();
    }, 200);
  };

  const watchers = [
    vscode.workspace.createFileSystemWatcher("**/.guidance/**"),
    vscode.workspace.createFileSystemWatcher("**/AGENTS.md"),
    vscode.workspace.createFileSystemWatcher("**/warna.manifest.json"),
  ];
  for (const watcher of watchers) {
    context.subscriptions.push(
      watcher,
      watcher.onDidCreate(scheduleRefresh),
      watcher.onDidChange(scheduleRefresh),
      watcher.onDidDelete(scheduleRefresh),
    );
  }

  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor(() => refresh()),
    vscode.workspace.onDidChangeWorkspaceFolders(() => refresh()),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration("aioWarna")) refresh();
    }),
  );

  refresh();
}

function deactivate() {
  // All disposables (watchers, tree views, timers via disposables) are released by VS Code.
}

module.exports = { activate, deactivate };
