/**
 * Tree data providers for the three AIO-WARNA views.
 *
 * Every provider holds the latest `loadState()` result and re-renders on demand;
 * no state is cached beyond the last refresh, so disk stays the single source of truth.
 */
const vscode = require("vscode");
const { existsSync } = require("node:fs");

const icon = (id) => new vscode.ThemeIcon(id);

/** Shared base: a provider that emits `onDidChangeTreeData` and renders plain node objects. */
class BaseProvider {
  constructor() {
    this._emitter = new vscode.EventEmitter();
    this.onDidChangeTreeData = this._emitter.event;
    this.data = null;
  }

  set(data) {
    this.data = data;
    this._emitter.fire(undefined);
  }

  refresh() {
    this._emitter.fire(undefined);
  }

  getTreeItem(node) {
    return node.item;
  }

  getChildren(node) {
    if (node) return node.children ?? [];
    return this.roots();
  }

  roots() {
    return [];
  }
}

/** Node helpers. */
const row = (label, description, iconId, extra = {}) => ({
  item: {
    label,
    description,
    iconPath: iconId ? icon(iconId) : undefined,
    collapsibleState: extra.collapsible ? vscode.TreeItemCollapsibleState.Collapsed : vscode.TreeItemCollapsibleState.None,
    tooltip: extra.tooltip,
    command: extra.command,
    contextValue: extra.context,
  },
  children: extra.children ?? [],
});

/** Click command that opens a state file in the editor (only when it exists on disk). */
const open = (path) =>
  path && existsSync(path) ? { command: "vscode.open", title: "Open", arguments: [vscode.Uri.file(path)] } : undefined;

/** Single info row when the folder is absent/partial (actions live in the Setup view). */
function infoRoot(state) {
  const message = state?.message ?? "WARNA not detected.";
  return [row(message, "", "info", { tooltip: message })];
}

class RulesProvider extends BaseProvider {
  roots() {
    const state = this.data;
    if (!state || state.kind !== "ready") return infoRoot(state);
    const { rules, budget, overBudget } = state.state;
    const paths = state.paths ?? {};
    const budgetChildren = budget.map((entry) =>
      row(`${entry.name}`, `${entry.lines}/${entry.max} lines`, entry.over ? "warning" : "pass", {
        tooltip: `${entry.name}: ${entry.lines} of ${entry.max} lines`,
        command: open(entry.file),
      }),
    );
    return [
      row("Rules", `${rules.count} across ${rules.docs} file(s)`, "law", {
        tooltip: "Bullets counted in AGENTS_RULES.md + mandatory/*.md",
        command: open(paths.rules),
      }),
      row("Budgets", overBudget ? `${overBudget} over limit` : "within limits", overBudget ? "warning" : "pass", {
        collapsible: budgetChildren.length > 0,
        children: budgetChildren,
      }),
      row("Lint", "", "checklist", {
        command: { command: "aioWarna.lint", title: "Lint" },
      }),
    ];
  }
}

class TasksProvider extends BaseProvider {
  roots() {
    const state = this.data;
    if (!state || state.kind !== "ready") return infoRoot(state);
    const { plan, status } = state.state;
    const paths = state.paths ?? {};
    const groups = [];
    if (plan.items.length > 0) {
      groups.push(
        row("PLAN", `${plan.pending} pending · ${plan.done} done`, "list-unordered", {
          collapsible: true,
          command: open(paths.plan),
          children: plan.items.map((item) =>
            row(item.text, item.done ? "done" : "", item.done ? "check" : "circle-large-outline", {
              command: open(paths.plan),
            }),
          ),
        }),
      );
    }
    if (status.cards.length > 0) {
      groups.push(
        row("STATUS", `${status.cards.length} card(s)`, "notebook", {
          collapsible: true,
          command: open(paths.status),
          children: status.cards.map((card) => row(card.title, card.state, "bookmark", { command: open(paths.status) })),
        }),
      );
    }
    if (groups.length === 0) groups.push(row("No tasks", "PLAN and STATUS are empty", "info"));
    return groups;
  }
}

class ClaimsProvider extends BaseProvider {
  roots() {
    const state = this.data;
    if (!state || state.kind !== "ready") return infoRoot(state);
    const { claims, activeClaims } = state.state;
    const paths = state.paths ?? {};
    if (claims.length === 0) return [row("No claims", "REGISTRY has no active rows", "info")];
    return [
      row("Active claims", `${activeClaims} live`, activeClaims ? "lock" : "unlock", {
        collapsible: true,
        command: open(paths.registry),
        children: claims.map((claim) =>
          row(
            claim.task || "(no task)",
            `${claim.agent} · ${claim.dimension} · ${claim.state}`,
            claim.active ? "lock" : "circle-outline",
            {
              tooltip: `Scope: ${claim.scope}\nUpdated: ${claim.updated}`,
              command: open(paths.registry),
            },
          ),
        ),
      }),
    ];
  }
}

/** Bottom view, visible only while the workspace is not integrated (`aioWarna.footprint != ready`). */
class SetupProvider extends BaseProvider {
  roots() {
    const state = this.data;
    if (state?.kind === "ready") return [];
    return [
      row("Integrate WARNA", state?.kind === "partial" ? "repair manifest" : "scaffold template", "add", {
        command: { command: "aioWarna.integrate", title: "Integrate WARNA" },
      }),
      row("Refresh", "", "refresh", {
        command: { command: "aioWarna.refresh", title: "Refresh" },
      }),
    ];
  }
}

/** Flat list of command buttons (no collapsible groups) — run any ritual manually. */
class CommandsProvider extends BaseProvider {
  roots() {
    const ready = this.data?.kind === "ready";
    const commands = [
      ["Start", "session start (STEP 0)", "play", "aioWarna.start"],
      ["Checkpoint (CP-3)", "session cp", "debug-step-over", "aioWarna.cp"],
      ["Lint", "session lint", "checklist", "aioWarna.lint"],
      ["Review", "session review", "eye", "aioWarna.review"],
      ["End (handoff)", "session end", "debug-stop", "aioWarna.end"],
      ["Integrate WARNA", "warna init", "add", "aioWarna.integrate"],
      ["Refresh", "re-read workspace state", "refresh", "aioWarna.refresh"],
    ];
    const visible = ready
      ? commands
      : commands.filter(([, , , id]) => id === "aioWarna.integrate" || id === "aioWarna.refresh");
    return visible.map(([label, description, iconId, id]) =>
      row(label, description, iconId, { command: { command: id, title: label } }),
    );
  }
}

module.exports = { RulesProvider, TasksProvider, ClaimsProvider, SetupProvider, CommandsProvider };
