import type { App, Command } from "obsidian";

export interface DockAction {
  ref: string;
  name: string;
  icon?: string;
  pluginId: string;
  pluginLabel: string;
  kind: "command" | "ribbon";
  commandId?: string;
  ribbonLabel?: string;
}

const CORE_IDS = new Set([
  "app",
  "editor",
  "workspace",
  "file-explorer",
  "global-search",
  "switcher",
  "graph",
  "canvas",
  "backlink",
  "outgoing-link",
  "tag-pane",
  "properties",
  "page-preview",
  "daily-notes",
  "templates",
  "command-palette",
  "bookmarks",
  "outline",
  "word-count",
  "slides",
  "audio-recorder",
  "random-note",
  "note-composer",
  "markdown-importer",
  "zk-prefixer",
  "file-recovery",
  "bases",
  "footnotes",
  "publish",
  "sync",
]);

export function extractIconName(el: Element): string | undefined {
  const svg = el.querySelector("svg");
  if (!svg) return undefined;
  for (const cls of Array.from(svg.classList)) {
    if (cls.startsWith("lucide-")) return cls.slice("lucide-".length);
  }
  const dataIcon = svg.getAttribute("data-icon");
  return dataIcon || undefined;
}

const RIBBON_SELECTOR =
  ".workspace-ribbon .side-dock-ribbon-action, .workspace-ribbon .workspace-ribbon-action, .workspace-drawer-ribbon .side-dock-ribbon-action";

interface CachedRibbonIcon {
  icon?: string;
  svg?: string;
}

/**
 * Icon metadata of ribbon buttons, keyed by their label. Command Dock detaches
 * assigned ribbon buttons from the DOM, so lookups by label must survive
 * after they are hidden. Call cacheRibbonIcons() while the original buttons
 * are still attached.
 */
const ribbonIconCache = new Map<string, CachedRibbonIcon>();

/**
 * Original ribbon buttons keyed by their label. Detached buttons are kept
 * here so clicking a category popup item can still trigger the button even
 * after Command Dock removed it from the DOM.
 */
const ribbonElementCache = new Map<string, HTMLElement>();

export function cacheRibbonIcons(): void {
  document.querySelectorAll<HTMLElement>(RIBBON_SELECTOR).forEach((el) => {
    if (el.classList.contains("cmd-dock-group-btn")) return;
    const label = (el.getAttribute("aria-label") || el.getAttribute("data-original-label") || "").trim();
    if (!label) return;
    ribbonElementCache.set(label, el);
    const svg = el.querySelector("svg");
    ribbonIconCache.set(label, {
      icon: extractIconName(el),
      svg: svg ? svg.outerHTML : undefined,
    });
  });
}

function findRibbonButton(label: string): HTMLElement | undefined {
  const live = findRibbonElement(label, true);
  if (live) return live;
  const cached = ribbonElementCache.get(label);
  if (cached) return cached;
  const normalized = normalizeName(label);
  for (const [key, el] of ribbonElementCache) {
    if (normalizeName(key) === normalized) return el;
  }
  return undefined;
}

function findRibbonElement(label: string, normalized = false): HTMLElement | undefined {
  const target = normalizeName(label);
  const elements = Array.from(document.querySelectorAll<HTMLElement>(RIBBON_SELECTOR));
  return elements.find((el) => {
    if (el.classList.contains("cmd-dock-group-btn")) return false;
    const aria = el.getAttribute("aria-label") || el.getAttribute("data-original-label") || "";
    if (aria === label) return true;
    if (!normalized) return false;
    return normalizeName(aria) === target;
  });
}

export function ribbonIconForLabel(label: string): string | undefined {
  const match = findRibbonElement(label, true);
  if (match) {
    const icon = extractIconName(match);
    if (icon) return icon;
  }
  const cached = ribbonIconCache.get(label);
  if (cached?.icon) return cached.icon;
  const normalized = normalizeName(label);
  for (const [key, value] of ribbonIconCache) {
    if (normalizeName(key) === normalized && value.icon) return value.icon;
  }
  return undefined;
}

export function normalizeName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function pluginLabel(app: App, pluginId: string): string {
  const plugins = (app as any).plugins?.plugins as Record<string, any> | undefined;
  const manifest = plugins?.[pluginId]?.manifest;
  if (manifest?.name) return String(manifest.name);
  if (CORE_IDS.has(pluginId) || pluginId === "workspace") return "Obsidian";
  return pluginId;
}

/** Collect all command actions and currently rendered ribbon actions. */
export function collectActions(app: App, ownerId: string): DockAction[] {
  const out: DockAction[] = [];
  const seen = new Set<string>();

  const commands = (app as any).commands?.commands as Record<string, Command & { icon?: string }> | undefined;
  if (commands) {
    for (const [id, cmd] of Object.entries(commands)) {
      if (!cmd || !id) continue;
      const pluginId = id.split(":")[0] || "app";
      if (pluginId === ownerId) continue;
      const ref = `command:${id}`;
      if (seen.has(ref)) continue;
      seen.add(ref);
      out.push({
        ref,
        name: cmd.name || id,
        icon: (cmd as any).icon,
        pluginId,
        pluginLabel: pluginLabel(app, pluginId),
        kind: "command",
        commandId: id,
      });
    }
  }

  out.sort((a, b) => {
    const p = a.pluginLabel.localeCompare(b.pluginLabel, "fr");
    return p !== 0 ? p : a.name.localeCompare(b.name, "fr");
  });

  const ribbonLabels = new Map<string, string | undefined>();
  document
    .querySelectorAll(
      ".workspace-ribbon .side-dock-ribbon-action, .workspace-ribbon .workspace-ribbon-action, .workspace-drawer-ribbon .side-dock-ribbon-action"
    )
    .forEach((el) => {
      if (el.classList.contains("cmd-dock-group-btn")) return;
      const label = el.getAttribute("aria-label") || el.getAttribute("data-original-label");
      if (!label) return;
      const trimmed = label.trim();
      if (!trimmed || ribbonLabels.has(trimmed)) return;
      ribbonLabels.set(trimmed, extractIconName(el));
    });

  const ribbonActions: DockAction[] = [];
  ribbonLabels.forEach((icon, label) => {
    const ref = `ribbon:${label}`;
    if (seen.has(ref)) return;
    seen.add(ref);
    ribbonActions.push({
      ref,
      name: label,
      icon,
      pluginId: "ribbon",
      pluginLabel: "Ruban",
      kind: "ribbon",
      ribbonLabel: label,
    });
  });
  ribbonActions.sort((a, b) => a.name.localeCompare(b.name, "fr"));

  return [...out, ...ribbonActions];
}

export function getCommand(app: App, commandId: string): Command | undefined {
  const commands = (app as any).commands?.commands as Record<string, Command> | undefined;
  return commands?.[commandId];
}

export function commandName(app: App, commandId: string): string {
  return getCommand(app, commandId)?.name ?? "";
}

/** Execute a stored action reference. Returns true if something was triggered. */
export function executeAction(app: App, ref: string): boolean {
  if (ref.startsWith("command:")) {
    const id = ref.slice("command:".length);
    try {
      return Boolean((app as any).commands?.executeCommandById(id));
    } catch (e) {
      console.error("Command Dock: failed to execute command", id, e);
      return false;
    }
  }
  if (ref.startsWith("ribbon:")) {
    const label = ref.slice("ribbon:".length);
    const target = findRibbonButton(label);
    if (target) {
      target.click();
      return true;
    }
    return false;
  }
  return false;
}

/** Resolve the displayed title for an action ref without needing the DOM. */
export function resolveActionLabel(app: App, ref: string, alias?: string): string {
  if (ref.startsWith("command:")) {
    const name = commandName(app, ref.slice("command:".length));
    if (name) return name;
  }
  if (ref.startsWith("ribbon:")) {
    return ref.slice("ribbon:".length);
  }
  return alias || ref;
}

/** Human-readable source label for an action ref (plugin name, or empty for ribbon refs). */
export function resolveActionSource(app: App, ref: string): string {
  if (ref.startsWith("command:")) {
    const id = ref.slice("command:".length);
    return pluginLabel(app, id.split(":")[0] || "app");
  }
  // Ribbon references have no meaningful plugin source; hiding the generic
  // "Ruban" label avoids repeating it under every item in a category popup.
  if (ref.startsWith("ribbon:")) return "";
  return "";
}

/** Raw SVG markup of the original ribbon icon, for icons that are not Lucide. */
export function resolveActionSvg(app: App, ref: string): string | undefined {
  let label = "";
  if (ref.startsWith("ribbon:")) {
    label = ref.slice("ribbon:".length);
  } else if (ref.startsWith("command:")) {
    label = commandName(app, ref.slice("command:".length));
  }
  if (!label) return undefined;
  const match = findRibbonElement(label, true);
  const svg = match?.querySelector("svg");
  if (match && svg) {
    ribbonIconCache.set(label, { icon: extractIconName(match), svg: svg.outerHTML });
    return svg.outerHTML;
  }
  const cached = ribbonIconCache.get(label);
  if (cached?.svg) return cached.svg;
  const normalized = normalizeName(label);
  for (const [key, value] of ribbonIconCache) {
    if (normalizeName(key) === normalized && value.svg) return value.svg;
  }
  return undefined;
}

/** Resolve Lucide icon for an action ref, if available. */
export function resolveActionIcon(app: App, ref: string): string | undefined {
  if (ref.startsWith("command:")) {
    const id = ref.slice("command:".length);
    const icon = (getCommand(app, id) as any)?.icon;
    if (icon) return String(icon).replace(/^lucide-/, "");
    const name = commandName(app, id);
    if (name) {
      const normalized = normalizeName(name);
      const selector =
        ".workspace-ribbon .side-dock-ribbon-action, .workspace-ribbon .workspace-ribbon-action, .workspace-drawer-ribbon .side-dock-ribbon-action";
      const match = Array.from(document.querySelectorAll<HTMLElement>(selector)).find(
        (el) =>
          !el.classList.contains("cmd-dock-group-btn") &&
          normalizeName(el.getAttribute("aria-label") || el.getAttribute("data-original-label") || "") === normalized
      );
      if (match) return extractIconName(match);
    }
    return undefined;
  }
  if (ref.startsWith("ribbon:")) {
    return ribbonIconForLabel(ref.slice("ribbon:".length));
  }
  return undefined;
}
