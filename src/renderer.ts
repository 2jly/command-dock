import { App, setIcon } from "obsidian";
import { DockData, Category } from "./types";
import { Scheduler } from "./scheduler";
import { executeAction, normalizeName, resolveActionIcon, resolveActionLabel } from "./actions";

export interface RendererHost {
  app: App;
  getData(): DockData;
  save(): void;
}

const GROUP_CLASS = "cmd-dock-group-btn";
const HIDDEN_SOURCE_CLASS = "cmd-dock-hidden-source";

export class DockRenderer {
  private readonly scheduler: Scheduler;
  private observer: MutationObserver | null = null;
  private popupEl: HTMLElement | null = null;
  private popupAnchor: HTMLElement | null = null;
  private suppressObserver = 0;

  constructor(private readonly host: RendererHost) {
    this.scheduler = new Scheduler(() => this.apply(), 60);
  }

  start(): void {
    this.scheduler.schedule();
    this.observer = new MutationObserver((mutations) => {
      if (this.suppressObserver > 0) return;
      let relevant = false;
      for (const mutation of mutations) {
        for (const node of Array.from(mutation.addedNodes)) {
          if (this.isRelevantNode(node)) {
            relevant = true;
            break;
          }
        }
        if (relevant) break;
        for (const node of Array.from(mutation.removedNodes)) {
          if (this.isRelevantNode(node)) {
            relevant = true;
            break;
          }
        }
        if (relevant) break;
      }
      if (relevant) this.scheduler.schedule();
    });
    this.observer.observe(document.body, { childList: true, subtree: true });
  }

  stop(): void {
    this.scheduler.cancel();
    this.observer?.disconnect();
    this.observer = null;
    this.closePopup();
    this.clearButtons();
    this.unhideSources();
  }

  refresh(): void {
    this.scheduler.schedule();
  }

  private isRelevantNode(node: Node): boolean {
    if (node.nodeType !== 1) return false;
    const el = node as HTMLElement;
    if (el.classList?.contains(GROUP_CLASS)) return false;
    if (el.classList?.contains("side-dock-ribbon-action") || el.classList?.contains("workspace-ribbon-action")) {
      return true;
    }
    if (el.classList?.contains("workspace-ribbon")) return true;
    if (el.querySelector?.(".side-dock-ribbon-action, .workspace-ribbon-action, .workspace-ribbon")) return true;
    return false;
  }

  private ribbonElements(): HTMLElement[] {
    return Array.from(
      document.querySelectorAll<HTMLElement>(
        ".workspace-ribbon .side-dock-ribbon-action, .workspace-ribbon .workspace-ribbon-action, .workspace-drawer-ribbon .side-dock-ribbon-action"
      )
    );
  }

  private getRibbon(side: "left" | "right"): HTMLElement | null {
    const ribbons = Array.from(document.querySelectorAll<HTMLElement>(".workspace-ribbon"));
    for (const el of ribbons) {
      const isRight = el.classList.contains("mod-right") || el.classList.contains("mod-secondary");
      if (side === "right" && isRight) return el;
      if (side === "left" && !isRight) return el;
    }
    return null;
  }

  private clearButtons(): void {
    document.querySelectorAll(`.${GROUP_CLASS}`).forEach((el) => el.remove());
  }

  private unhideSources(): void {
    document.querySelectorAll(`.${HIDDEN_SOURCE_CLASS}`).forEach((el) => el.classList.remove(HIDDEN_SOURCE_CLASS));
  }

  private apply(): void {
    this.suppressObserver++;
    try {
      this.closePopup();
      this.clearButtons();
      this.unhideSources();

      const data = this.host.getData();
      if (!data.settings.enabled || data.categories.length === 0) return;

      const categories = [...data.categories].sort((a, b) => a.order - b.order);

      if (data.settings.hideAssignedIcons) {
        this.hideAssignedSources(data.categories);
      }

      for (const category of categories) {
        const ribbon = this.getRibbon(category.side);
        if (!ribbon) continue;
        ribbon.appendChild(this.createGroupButton(category));
      }
    } catch (e) {
      console.error("Command Dock: apply failed", e);
    } finally {
      this.suppressObserver--;
    }
  }

  private createGroupButton(category: Category): HTMLElement {
    const btn = document.createElement("div");
    btn.className = `clickable-icon side-dock-ribbon-action ${GROUP_CLASS}`;
    btn.setAttribute("role", "button");
    btn.setAttribute("tabindex", "0");
    btn.setAttribute("aria-label", category.name || "Command Dock");
    btn.dataset.cmdDockCat = category.id;
    if (category.color) btn.style.color = category.color;
    setIcon(btn, category.icon?.trim() || "layers");

    const open = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
      this.togglePopup(category.id, btn);
    };
    btn.addEventListener("click", open);
    btn.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        open(event);
      }
    });
    return btn;
  }

  private hideAssignedSources(categories: Category[]): void {
    const assignedRibbonLabels = new Set<string>();
    const assignedCommands = new Set<string>();
    const assignedCommandNames = new Set<string>();

    for (const category of categories) {
      for (const action of category.actions) {
        if (action.ref.startsWith("ribbon:")) {
          assignedRibbonLabels.add(action.ref.slice("ribbon:".length));
          if (action.alias) assignedRibbonLabels.add(action.alias);
        } else if (action.ref.startsWith("command:")) {
          const id = action.ref.slice("command:".length);
          assignedCommands.add(id);
          const name = resolveActionLabel(this.host.app, action.ref, action.alias);
          if (name) assignedCommandNames.add(normalizeName(name));
        }
      }
    }

    for (const el of this.ribbonElements()) {
      if (el.classList.contains(GROUP_CLASS)) continue;
      const label = el.getAttribute("aria-label") || el.getAttribute("data-original-label") || "";
      const dataAction = el.getAttribute("data-action-id") || el.getAttribute("data-command-id") || "";
      const normalizedLabel = normalizeName(label);
      const matchesRibbon = label && assignedRibbonLabels.has(label);
      const matchesCommandName =
        normalizedLabel && assignedCommandNames.size > 0 && assignedCommandNames.has(normalizedLabel);
      const matchesDataAction =
        dataAction &&
        (assignedCommands.has(dataAction) ||
          assignedCommands.has(dataAction.replace(/^cmd:/, "")) ||
          assignedCommandNames.has(normalizeName(dataAction)));
      if (matchesRibbon || matchesCommandName || matchesDataAction) {
        el.classList.add(HIDDEN_SOURCE_CLASS);
      }
    }
  }

  private togglePopup(categoryId: string, anchor: HTMLElement): void {
    if (this.popupEl && this.popupAnchor === anchor) {
      this.closePopup();
      return;
    }
    this.openPopup(categoryId, anchor);
  }

  private openPopup(categoryId: string, anchor: HTMLElement): void {
    this.closePopup();
    const data = this.host.getData();
    const category = data.categories.find((c) => c.id === categoryId);
    if (!category) return;

    const popup = document.createElement("div");
    popup.className = "cmd-dock-popup";
    const header = popup.createDiv({ cls: "cmd-dock-popup-title" });
    header.setText(category.name || "Command Dock");

    if (category.actions.length === 0) {
      popup.createDiv({ cls: "cmd-dock-popup-empty", text: "Aucune action dans cette catégorie." });
    } else {
      for (const actionRef of category.actions) {
        const row = popup.createEl("button", { cls: "cmd-dock-popup-item", attr: { type: "button" } });
        const iconEl = row.createSpan({ cls: "cmd-dock-popup-icon" });
        const icon = resolveActionIcon(this.host.app, actionRef.ref);
        setIcon(iconEl, icon || "terminal");
        row.createSpan({ cls: "cmd-dock-popup-label", text: resolveActionLabel(this.host.app, actionRef.ref, actionRef.alias) });
        row.addEventListener("click", (event) => {
          event.preventDefault();
          event.stopPropagation();
          const ok = executeAction(this.host.app, actionRef.ref);
          if (!ok) {
            row.classList.add("cmd-dock-popup-item-failed");
          }
          this.closePopup();
        });
      }
    }

    document.body.appendChild(popup);
    this.popupEl = popup;
    this.popupAnchor = anchor;
    this.positionPopup(popup, anchor, category.side);

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (popup.contains(target) || anchor.contains(target)) return;
      this.closePopup();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        this.closePopup();
        anchor.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown, true);
    // Store cleanup on element for closePopup
    (popup as any)._cmdDockCleanup = () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown, true);
    };
    const first = popup.querySelector<HTMLElement>(".cmd-dock-popup-item");
    first?.focus();
  }

  private positionPopup(popup: HTMLElement, anchor: HTMLElement, side: "left" | "right"): void {
    const rect = anchor.getBoundingClientRect();
    const margin = 8;
    const popupRect = popup.getBoundingClientRect();
    let left: number;
    if (side === "right") {
      left = rect.left - popupRect.width - margin;
    } else {
      left = rect.right + margin;
    }
    left = Math.max(margin, Math.min(left, window.innerWidth - popupRect.width - margin));
    let top = rect.top;
    top = Math.max(margin, Math.min(top, window.innerHeight - popupRect.height - margin));
    popup.style.left = `${Math.round(left)}px`;
    popup.style.top = `${Math.round(top)}px`;
  }

  private closePopup(): void {
    if (!this.popupEl) return;
    const cleanup = (this.popupEl as any)._cmdDockCleanup;
    if (typeof cleanup === "function") cleanup();
    this.popupEl.remove();
    this.popupEl = null;
    this.popupAnchor = null;
  }
}
