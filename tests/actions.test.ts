import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  collectActions,
  executeAction,
  extractIconName,
  normalizeName,
  resolveActionIcon,
  resolveActionLabel,
  resolveActionSource,
  resolveActionSvg,
} from "../src/actions";

function makeApp() {
  const commands: Record<string, any> = {
    "app:open": { id: "app:open", name: "Open something", icon: "lucide-star" },
    "operon:open-task-finder": { id: "operon:open-task-finder", name: "Task Finder" },
    "other:do": { id: "other:do", name: "Do thing" },
  };
  const executeCommandById = vi.fn((id: string) => !!commands[id]);
  const app: any = {
    commands: { commands, executeCommandById },
    plugins: {
      plugins: {
        operon: { manifest: { name: "Operon" } },
        other: { manifest: { name: "Other Plugin" } },
      },
    },
  };
  return { app, executeCommandById };
}

function setupRibbon() {
  document.body.innerHTML = `
    <div class="workspace-ribbon mod-primary">
      <div class="side-dock-actions">
        <div class="side-dock-ribbon-action" aria-label="Tasks">
          <svg class="svg-icon lucide-list-todo"></svg>
        </div>
        <div class="side-dock-ribbon-action" aria-label="Custom">
          <svg class="svg-icon custom-icon"><path></path></svg>
        </div>
      </div>
    </div>
  `;
}

describe("normalizeName", () => {
  it("strips accents and punctuation", () => {
    expect(normalizeName("Étudier — 3 h (test)")).toBe("etudier 3 h test");
    expect(normalizeName("  Open_Task  ")).toBe("open task");
  });
});

describe("icons & labels", () => {
  beforeEach(() => {
    setupRibbon();
  });

  it("extracts lucide icon names", () => {
    const el = document.querySelector('[aria-label="Tasks"]')!;
    expect(extractIconName(el)).toBe("list-todo");
    const custom = document.querySelector('[aria-label="Custom"]')!;
    expect(extractIconName(custom)).toBeUndefined();
  });

  it("resolves action icons from commands and ribbon", () => {
    const { app } = makeApp();
    expect(resolveActionIcon(app, "command:app:open")).toBe("star");
    expect(resolveActionIcon(app, "ribbon:Tasks")).toBe("list-todo");
    expect(resolveActionIcon(app, "command:operon:open-task-finder")).toBeUndefined();
    expect(resolveActionIcon(app, "unknown:x")).toBeUndefined();
  });

  it("resolves raw SVG for non-lucide ribbon icons", () => {
    const { app } = makeApp();
    expect(resolveActionSvg(app, "ribbon:Custom")).toContain("custom-icon");
    expect(resolveActionSvg(app, "ribbon:Missing")).toBeUndefined();
  });

  it("resolves labels and sources", () => {
    const { app } = makeApp();
    expect(resolveActionLabel(app, "command:operon:open-task-finder")).toBe("Task Finder");
    expect(resolveActionLabel(app, "command:missing:x", "Alias")).toBe("Alias");
    expect(resolveActionLabel(app, "ribbon:Tasks")).toBe("Tasks");
    expect(resolveActionSource(app, "command:other:do")).toBe("Other Plugin");
    expect(resolveActionSource(app, "command:app:open")).toBe("Obsidian");
    expect(resolveActionSource(app, "command:unknown:x")).toBe("unknown");
    expect(resolveActionSource(app, "ribbon:Tasks")).toBe("Ruban");
    expect(resolveActionSource(app, "weird")).toBe("");
  });
});

describe("collectActions", () => {
  beforeEach(() => setupRibbon());

  it("collects commands and ribbon actions, excluding owner plugin", () => {
    const { app } = makeApp();
    (app.commands.commands as any)["command-dock:own"] = { id: "command-dock:own", name: "Own" };
    const actions = collectActions(app, "command-dock");
    const refs = actions.map((a) => a.ref);
    expect(refs).toContain("command:app:open");
    expect(refs).toContain("command:operon:open-task-finder");
    expect(refs).not.toContain("command:command-dock:own");
    expect(refs).toContain("ribbon:Tasks");
    expect(refs).toContain("ribbon:Custom");
    const ribbon = actions.find((a) => a.ref === "ribbon:Tasks");
    expect(ribbon?.icon).toBe("list-todo");
    const cmd = actions.find((a) => a.ref === "command:operon:open-task-finder");
    expect(cmd?.pluginLabel).toBe("Operon");
  });
});

describe("executeAction", () => {
  beforeEach(() => setupRibbon());

  it("executes commands", () => {
    const { app, executeCommandById } = makeApp();
    expect(executeAction(app, "command:app:open")).toBe(true);
    expect(executeCommandById).toHaveBeenCalledWith("app:open");
    expect(executeAction(app, "command:does:not-exist")).toBe(false);
  });

  it("clicks ribbon buttons by label", () => {
    const { app } = makeApp();
    const btn = document.querySelector<HTMLElement>('[aria-label="Tasks"]')!;
    const click = vi.fn();
    btn.addEventListener("click", click);
    expect(executeAction(app, "ribbon:Tasks")).toBe(true);
    expect(click).toHaveBeenCalledOnce();
    expect(executeAction(app, "ribbon:Missing")).toBe(false);
  });

  it("returns false for unknown refs", () => {
    const { app } = makeApp();
    expect(executeAction(app, "nope")).toBe(false);
  });
});
