import { App, setIcon } from "obsidian";
import { DockData, Category, ActionRef } from "./types";
import { Scheduler } from "./scheduler";
import { getTranslator } from "./i18n";
import {
  cacheRibbonIcons,
  executeAction,
  normalizeName,
  resolveActionIcon,
  resolveActionLabel,
  resolveActionSource,
  resolveActionSvg,
} from "./actions";

export interface RendererHost {
  app: App;
  getData(): DockData;
  save(): void;
  moveActionTo?(categoryId: string, from: number, to: number): void;
  moveCategoryTo?(fromId: string, toId: string, after: boolean): void;
}

interface ResolvedAction {
  ref: string;
  alias?: string;
  label: string;
  icon: string;
  svg?: string;
  source: string;
}

const GROUP_CLASS = "cmd-dock-group-btn";
const HIDDEN_SOURCE_CLASS = "cmd-dock-hidden-source";

export class DockRenderer {
  private readonly scheduler: Scheduler;
  private observer: MutationObserver | null = null;
  private popupEl: HTMLElement | null = null;
  private popupAnchor: HTMLElement | null = null;
  private suppressObserver = 0;
  private hoverOpenTimer: number | null = null;
  private hoverCloseTimer: number | null = null;
  private observedContainers = new WeakSet<HTMLElement>();
  private lastSignature = "";
  private popupCache = new Map<string, ResolvedAction[]>();
  private popupTemplateCache = new Map<string, HTMLElement>();
  private anchorRects = new WeakMap<HTMLElement, DOMRect>();
  private detachedSources: Array<{ el: HTMLElement; parent: HTMLElement; next: Node | null }> = [];
  private detachedLoose: Array<{ el: HTMLElement; parent: HTMLElement; next: Node | null }> = [];
  private prebuildTimer: number | null = null;
  private dragAction: { categoryId: string; from: number } | null = null;
  private dragCategory: { id: string } | null = null;
  private suppressClickUntil = 0;

  constructor(private readonly host: RendererHost) {
    this.scheduler = new Scheduler(() => this.apply(), 16);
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
  }

  stop(): void {
    this.scheduler.cancel();
    this.observer?.disconnect();
    this.observer = null;
    this.observedContainers = new WeakSet<HTMLElement>();
    this.lastSignature = "";
    this.popupCache.clear();
    this.popupTemplateCache.clear();
    if (this.prebuildTimer !== null) {
      window.clearTimeout(this.prebuildTimer);
      this.prebuildTimer = null;
    }
    this.clearHoverTimers();
    this.closePopup();
    this.clearButtons();
    this.unhideSources();
  }

  refresh(): void {
    this.scheduler.schedule();
  }

  /**
   * Cheap handler for Obsidian's frequent `layout-change` event: only schedules
   * a rebuild when our buttons are actually missing or detached.
   */
  refreshOnLayoutChange(): void {
    const data = this.host.getData();
    const expected = data.settings.enabled ? data.categories.length : 0;
    const buttons = document.querySelectorAll<HTMLElement>(`.${GROUP_CLASS}`);
    if (buttons.length === expected) {
      let allConnected = true;
      for (let i = 0; i < buttons.length; i++) {
        if (!buttons[i].isConnected) {
          allConnected = false;
          break;
        }
      }
      if (allConnected) {
        this.observeContainers();
        return;
      }
    }
    this.scheduler.schedule();
  }

  private isRelevantNode(node: Node): boolean {
    if (node.nodeType !== 1) return false;
    const el = node as HTMLElement;
    if (el.classList?.contains(GROUP_CLASS) || el.classList?.contains(HIDDEN_SOURCE_CLASS)) return false;
    if (el.classList?.contains("side-dock-ribbon-action") || el.classList?.contains("workspace-ribbon-action")) {
      return true;
    }
    if (el.classList?.contains("workspace-ribbon") || el.classList?.contains("side-dock-actions")) return true;
    return false;
  }

  /** Observe only the ribbon action containers instead of the whole document. */
  private observeContainers(): void {
    if (!this.observer) return;
    const containers = Array.from(document.querySelectorAll<HTMLElement>(".workspace-ribbon > .side-dock-actions"));
    for (const container of containers) {
      if (this.observedContainers.has(container)) continue;
      this.observedContainers.add(container);
      this.observer.observe(container, { childList: true });
    }
  }

  private ribbonElements(): HTMLElement[] {
    return Array.from(
      document.querySelectorAll<HTMLElement>(
        ".workspace-ribbon .side-dock-ribbon-action, .workspace-ribbon .workspace-ribbon-action, .workspace-drawer-ribbon .side-dock-ribbon-action"
      )
    );
  }

  /** Returns the scrolling actions container of the requested ribbon side. */
  private getRibbonActionsContainer(side: "left" | "right"): HTMLElement | null {
    const ribbons = Array.from(document.querySelectorAll<HTMLElement>(".workspace-ribbon"));
    for (const ribbon of ribbons) {
      const isRight = ribbon.classList.contains("mod-right") || ribbon.classList.contains("mod-secondary");
      if (side === "right" && !isRight) continue;
      if (side === "left" && isRight) continue;
      const actions = ribbon.querySelector<HTMLElement>(":scope > .side-dock-actions");
      return actions ?? ribbon;
    }
    return null;
  }

  private clearButtons(): void {
    document.querySelectorAll(`.${GROUP_CLASS}`).forEach((el) => el.remove());
  }

  private unhideSources(): void {
    // Restore ribbon buttons detached by Command Dock at their original position.
    for (const entry of [...this.detachedLoose, ...this.detachedSources]) {
      entry.el.classList.remove(HIDDEN_SOURCE_CLASS);
      const parent = entry.parent;
      if (!parent.isConnected) continue;
      if (entry.next && entry.next.parentNode === parent) {
        parent.insertBefore(entry.el, entry.next);
      } else if (entry.next === null) {
        parent.appendChild(entry.el);
      } else {
        const marker = parent.querySelector(`.${GROUP_CLASS}`);
        if (marker) parent.insertBefore(entry.el, marker);
        else parent.appendChild(entry.el);
      }
    }
    this.detachedSources = [];
    this.detachedLoose = [];
    document.querySelectorAll(`.${HIDDEN_SOURCE_CLASS}`).forEach((el) => el.classList.remove(HIDDEN_SOURCE_CLASS));
  }

  private apply(): void {
    this.suppressObserver++;
    try {
      const data = this.host.getData();
      const categories = [...data.categories].sort((a, b) => a.order - b.order);
      const ribbonSignature = this.ribbonElements()
        .map((el) => el.getAttribute("aria-label") || el.getAttribute("data-original-label") || "")
        .join("\u0001");
      const signature = JSON.stringify({
        enabled: data.settings.enabled,
        hide: data.settings.hideAssignedIcons,
        loose: data.settings.looseOrder,
        looseDisabled: data.settings.looseDisabled,
        cats: categories.map((c) => [c.id, c.name, c.icon, c.color, c.side, c.order, c.actions.map((a) => [a.ref, a.alias || "", a.icon || ""])]),
      }) + "|" + ribbonSignature;

      const existingButtons = document.querySelectorAll<HTMLElement>(`.${GROUP_CLASS}`);
      const allConnected = existingButtons.length === categories.length && Array.from(existingButtons).every((b) => b.isConnected);
      if (data.settings.enabled && signature === this.lastSignature && allConnected) {
        this.observeContainers();
        return;
      }
      if (signature !== this.lastSignature) {
        this.popupCache.clear();
        this.popupTemplateCache.clear();
      }
      this.lastSignature = signature;

      this.closePopup();
      this.clearButtons();
      this.unhideSources();
      // Remember icons of the original ribbon buttons before hiding them,
      // so category popups and settings keep resolving them afterwards.
      cacheRibbonIcons();

      if (!data.settings.enabled || categories.length === 0) {
        this.observeContainers();
        return;
      }

      const hideResult = data.settings.hideAssignedIcons
        ? this.hideAndLocateSources(categories)
        : { anchors: new Map<string, HTMLElement>(), hidden: [] as HTMLElement[] };
      const anchors = hideResult.anchors;
      const hiddenSet = new Set(hideResult.hidden);

      // Compute placement markers BEFORE detaching hidden ribbon buttons.
      const sideMarkers = new Map<"left" | "right", HTMLElement | null>();
      for (const side of ["left", "right"] as const) {
        const container = this.getRibbonActionsContainer(side);
        if (!container) continue;
        const sideCategories = categories.filter((c) => c.side === side).sort((a, b) => a.order - b.order);
        if (sideCategories.length === 0) continue;
        const children = Array.from(container.children);
        let earliestAnchor: HTMLElement | null = null;
        let earliestIndex = Infinity;
        for (const category of sideCategories) {
          const anchor = anchors.get(category.id);
          if (anchor && anchor.parentElement === container) {
            const idx = children.indexOf(anchor);
            if (idx >= 0 && idx < earliestIndex) {
              earliestIndex = idx;
              earliestAnchor = anchor;
            }
          }
        }
        if (earliestAnchor && hiddenSet.has(earliestAnchor)) {
          const marker = document.createElement("span");
          marker.className = "cmd-dock-placeholder";
          marker.style.display = "none";
          container.insertBefore(marker, earliestAnchor);
          sideMarkers.set(side, marker);
        } else {
          sideMarkers.set(side, earliestAnchor);
        }
      }

      // Remove assigned original ribbon buttons from the DOM entirely.
      // Keeping them as display:none elements breaks Obsidian's native
      // drag-and-drop index math for the remaining ribbon icons.
      for (const el of hideResult.hidden) this.detachSource(el);

      for (const side of ["left", "right"] as const) {
        const container = this.getRibbonActionsContainer(side);
        if (!container) continue;
        const sideCategories = categories.filter((c) => c.side === side).sort((a, b) => a.order - b.order);
        if (sideCategories.length === 0) continue;
        const marker = sideMarkers.get(side) ?? null;
        for (const category of sideCategories) {
          const btn = this.createGroupButton(category);
          if (marker && marker.parentElement === container) {
            container.insertBefore(btn, marker);
          } else {
            container.appendChild(btn);
          }
        }
        if (marker && marker.parentElement === container) marker.remove();
        this.applyLooseOrder(container, data.settings.looseOrder, data.settings.looseDisabled);
      }
      this.observeContainers();
      this.schedulePrebuild(categories);
    } catch (e) {
      console.error("Command Dock: apply failed", e);
    } finally {
      this.suppressObserver--;
    }
  }

  private schedulePrebuild(categories: Category[]): void {
    if (this.prebuildTimer !== null) window.clearTimeout(this.prebuildTimer);
    this.prebuildTimer = window.setTimeout(() => {
      this.prebuildTimer = null;
      for (const category of categories) {
        if (this.popupTemplateCache.has(category.id)) continue;
        try {
          this.popupTemplateCache.set(category.id, this.buildPopupTemplate(category));
        } catch (e) {
          console.error("Command Dock: prebuild failed", e);
        }
      }
    }, 120);
  }

  private createGroupButton(category: Category): HTMLElement {
    const btn = document.createElement("div");
    btn.className = `clickable-icon side-dock-ribbon-action ${GROUP_CLASS}`;
    btn.setAttribute("role", "button");
    btn.setAttribute("tabindex", "0");
    // No aria-label: Obsidian would show its native tooltip in addition to our popup header.
    btn.dataset.cmdDockLabel = category.name || "Command Dock";
    btn.dataset.cmdDockCat = category.id;
    if (category.color) {
      btn.style.color = category.color;
      btn.style.setProperty("--cmd-dock-accent", category.color);
    }
    setIcon(btn, category.icon?.trim() || "layers");

    const open = (event: Event) => {
      if (performance.now() < this.suppressClickUntil) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      const rect = this.anchorRects.get(btn) ?? btn.getBoundingClientRect();
      this.anchorRects.set(btn, rect);
      this.togglePopup(category.id, btn, rect);
    };
    btn.addEventListener("click", open);
    btn.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        open(event);
      }
    });
    btn.addEventListener("mouseenter", () => {
      const rect = btn.getBoundingClientRect();
      this.anchorRects.set(btn, rect);
      if (this.dragCategory || performance.now() < this.suppressClickUntil) return;
      if (!this.host.getData().settings.openOnHover) return;
      this.clearHoverCloseTimer();
      this.clearHoverOpenTimer();
      if (this.popupEl && this.popupAnchor === btn) return;
      this.openPopup(category.id, btn, rect);
    });
    btn.addEventListener("mouseleave", () => {
      this.clearHoverOpenTimer();
      this.scheduleHoverClose();
    });
    btn.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      this.beginPointerDrag(event, btn, category.id);
    });
    return btn;
  }

  private beginPointerDrag(event: PointerEvent, btn: HTMLElement, categoryId: string): void {
    const startX = event.clientX;
    const startY = event.clientY;
    let moved = false;
    let dropTarget: HTMLElement | null = null;
    let dropAfter = false;

    const clearIndicators = () => {
      document
        .querySelectorAll(".cmd-dock-group-btn")
        .forEach((el) => el.classList.remove("cmd-dock-drop-before", "cmd-dock-drop-after"));
    };

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!moved && Math.hypot(dx, dy) > 4) {
        moved = true;
        this.dragCategory = { id: categoryId };
        this.closePopup();
        this.clearHoverTimers();
        btn.classList.add("cmd-dock-dragging");
      }
      if (!moved) return;
      ev.preventDefault();
      const under = document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null;
      const target = under?.closest?.(".cmd-dock-group-btn") as HTMLElement | null;
      clearIndicators();
      if (target && target !== btn && target.dataset.cmdDockCat) {
        const rect = target.getBoundingClientRect();
        dropAfter = ev.clientY > rect.top + rect.height / 2;
        target.classList.add(dropAfter ? "cmd-dock-drop-after" : "cmd-dock-drop-before");
        dropTarget = target;
      } else {
        dropTarget = null;
      }
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove, true);
      window.removeEventListener("pointerup", onUp, true);
      window.removeEventListener("pointercancel", onUp, true);
      clearIndicators();
      btn.classList.remove("cmd-dock-dragging");
      this.dragCategory = null;
    };

    const onUp = (ev: PointerEvent) => {
      if (!moved) {
        cleanup();
        return;
      }
      ev.preventDefault();
      ev.stopPropagation();
      this.suppressClickUntil = performance.now() + 350;
      const target = dropTarget;
      const after = dropAfter;
      cleanup();
      const targetId = target?.dataset.cmdDockCat;
      if (target && targetId && targetId !== categoryId) {
        this.host.moveCategoryTo?.(categoryId, targetId, after);
      }
    };

    window.addEventListener("pointermove", onMove, true);
    window.addEventListener("pointerup", onUp, true);
    window.addEventListener("pointercancel", onUp, true);
  }

  /**
   * Hides original ribbon buttons assigned to categories and returns, for each
   * category, the element where its group button should be inserted (the first
   * assigned source element) so the ribbon keeps its original arrangement.
   */
  private applyLooseOrder(container: HTMLElement, order: string[], disabled: string[] = []): void {
    const disabledSet = new Set(disabled || []);
    const loose = Array.from(container.children).filter(
      (el): el is HTMLElement =>
        el instanceof HTMLElement &&
        !el.classList.contains(GROUP_CLASS) &&
        !el.classList.contains("cmd-dock-placeholder") &&
        (el.classList.contains("side-dock-ribbon-action") || el.classList.contains("workspace-ribbon-action"))
    );
    const labelOf = (el: HTMLElement) => el.getAttribute("aria-label") || el.getAttribute("data-original-label") || "";
    const activeLoose = loose.filter((el) => !disabledSet.has(labelOf(el)));
    const toDisable = loose.filter((el) => disabledSet.has(labelOf(el)));
    if (order && order.length > 0 && activeLoose.length >= 2) {
      const remaining = new Map<string, HTMLElement[]>();
      for (const el of activeLoose) {
        const label = labelOf(el);
        const arr = remaining.get(label) ?? [];
        arr.push(el);
        remaining.set(label, arr);
      }
      const desired: HTMLElement[] = [];
      for (const label of order) {
        const arr = remaining.get(label);
        if (arr && arr.length) desired.push(arr.shift() as HTMLElement);
      }
      for (const el of activeLoose) {
        const arr = remaining.get(labelOf(el));
        if (arr && arr.length && arr[0] === el) {
          desired.push(el);
          arr.shift();
        }
      }
      if (desired.length === activeLoose.length) {
        const same = activeLoose.every((el, i) => el === desired[i]);
        if (!same) for (const el of desired) container.appendChild(el);
      }
    }
    for (const el of toDisable) {
      const parent = el.parentElement;
      if (!parent) continue;
      this.detachedLoose.push({ el, parent, next: el.nextSibling });
      el.classList.add(HIDDEN_SOURCE_CLASS);
      el.remove();
    }
  }

  private detachSource(el: HTMLElement): void {
    const parent = el.parentElement;
    if (!parent) return;
    const next = el.nextSibling;
    el.classList.add(HIDDEN_SOURCE_CLASS);
    this.detachedSources.push({ el, parent, next });
    el.remove();
  }

  private hideAndLocateSources(categories: Category[]): { anchors: Map<string, HTMLElement>; hidden: HTMLElement[] } {
    const anchors = new Map<string, HTMLElement>();
    const hidden: HTMLElement[] = [];
    const ribbonElements = this.ribbonElements();

    const matches = (el: HTMLElement, action: ActionRef): boolean => {
      const label = el.getAttribute("aria-label") || el.getAttribute("data-original-label") || "";
      const dataAction = el.getAttribute("data-action-id") || el.getAttribute("data-command-id") || "";
      if (action.ref.startsWith("ribbon:")) {
        const target = action.ref.slice("ribbon:".length);
        return label === target || (!!action.alias && label === action.alias);
      }
      if (action.ref.startsWith("command:")) {
        const id = action.ref.slice("command:".length);
        if (dataAction && (dataAction === id || dataAction === `cmd:${id}`)) return true;
        const actionName = normalizeName(resolveActionLabel(this.host.app, action.ref, action.alias));
        return !!actionName && normalizeName(label) === actionName;
      }
      return false;
    };

    for (const el of ribbonElements) {
      if (el.classList.contains(GROUP_CLASS)) continue;
      let owner: Category | null = null;
      for (const category of categories) {
        if (category.actions.some((action) => matches(el, action))) {
          owner = category;
          break;
        }
      }
      if (!owner) continue;
      el.classList.add(HIDDEN_SOURCE_CLASS);
      hidden.push(el);
      if (!anchors.has(owner.id)) anchors.set(owner.id, el);
    }
    return { anchors, hidden };
  }

  private togglePopup(categoryId: string, anchor: HTMLElement, rect?: DOMRect): void {
    if (this.popupEl && this.popupAnchor === anchor) {
      this.closePopup();
      return;
    }
    this.openPopup(categoryId, anchor, rect);
  }

  private buildPopupTemplate(category: Category): HTMLElement {
    const popup = document.createElement("div");
    popup.className = `cmd-dock-popup cmd-dock-popup-${category.side}`;
    if (category.color) popup.style.setProperty("--cmd-dock-accent", category.color);

    const t = getTranslator(this.host.getData().settings.language);
    const header = popup.createDiv({ cls: "cmd-dock-popup-header" });
    const headerIcon = header.createSpan({ cls: "cmd-dock-popup-header-icon" });
    if (category.color) headerIcon.style.color = category.color;
    setIcon(headerIcon, category.icon?.trim() || "layers");
    const heading = header.createDiv({ cls: "cmd-dock-popup-heading" });
    heading.createDiv({ cls: "cmd-dock-popup-title", text: category.name || "Command Dock" });
    heading.createDiv({
      cls: "cmd-dock-popup-subtitle",
      text:
        category.actions.length === 1
          ? t("actionOne")
          : t("actionMany", { count: category.actions.length }),
    });

    if (category.actions.length === 0) {
      popup.createDiv({ cls: "cmd-dock-popup-empty", text: t("popupEmpty") });
    } else {
      const resolved = this.getResolvedActions(category);
      const list = popup.createDiv({ cls: "cmd-dock-popup-list" });
      resolved.forEach((action, index) => {
        const row = list.createEl("button", { cls: "cmd-dock-popup-item", attr: { type: "button" } });
        row.style.setProperty("--cmd-dock-i", String(index));
        row.dataset.cmdDockRef = action.ref;
        row.dataset.cmdDockIndex = String(index);
        row.dataset.cmdDockCatId = category.id;
        const iconEl = row.createSpan({ cls: "cmd-dock-popup-icon" });
        if (action.svg) iconEl.innerHTML = action.svg;
        else setIcon(iconEl, action.icon);
        const textWrap = row.createSpan({ cls: "cmd-dock-popup-text" });
        textWrap.createSpan({ cls: "cmd-dock-popup-label", text: action.label });
        if (action.source) textWrap.createSpan({ cls: "cmd-dock-popup-source", text: action.source });
        row.createSpan({ cls: "cmd-dock-popup-chevron", text: "›" });
      });
    }
    return popup;
  }

  private openPopup(categoryId: string, anchor: HTMLElement, rect?: DOMRect): void {
    this.closePopup();
    const data = this.host.getData();
    const category = data.categories.find((c) => c.id === categoryId);
    if (!category) return;

    let template = this.popupTemplateCache.get(category.id);
    if (!template) {
      template = this.buildPopupTemplate(category);
      this.popupTemplateCache.set(category.id, template);
    }
    const popup = template.cloneNode(true) as HTMLElement;
    popup.addEventListener("click", (event) => {
      const target = event.target as HTMLElement | null;
      const row = target?.closest?.(".cmd-dock-popup-item") as HTMLElement | null;
      if (!row || !popup.contains(row)) return;
      event.preventDefault();
      event.stopPropagation();
      const ref = row.dataset.cmdDockRef;
      if (ref) {
        const ok = executeAction(this.host.app, ref);
        if (!ok) row.classList.add("cmd-dock-popup-item-failed");
      }
      this.closePopup();
    });

    // Pointer-based reorder directly inside the category popup
    popup.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      const target = event.target as HTMLElement | null;
      const row = target?.closest?.(".cmd-dock-popup-item") as HTMLElement | null;
      if (!row || !popup.contains(row)) return;
      const from = Number(row.dataset.cmdDockIndex);
      if (!Number.isFinite(from)) return;
      this.beginPopupItemDrag(event, popup, category.id, from, row);
    });

    document.body.appendChild(popup);
    this.popupEl = popup;
    this.popupAnchor = anchor;
    document
      .querySelectorAll(".cmd-dock-group-btn.cmd-dock-active")
      .forEach((el) => el.classList.remove("cmd-dock-active"));
    anchor.classList.add("cmd-dock-active");
    this.positionPopup(popup, anchor, category.side, category.actions.length, rect ?? this.anchorRects.get(anchor));

    const onPopupEnter = () => this.clearHoverCloseTimer();
    const onPopupLeave = () => this.scheduleHoverClose();
    popup.addEventListener("mouseenter", onPopupEnter);
    popup.addEventListener("mouseleave", onPopupLeave);

    let onPointerDown: ((event: PointerEvent) => void) | null = null;
    if (data.settings.closeOnOutsideClick) {
      onPointerDown = (event: PointerEvent) => {
        const target = event.target as Node | null;
        if (!target) return;
        if (popup.contains(target) || anchor.contains(target)) return;
        this.closePopup();
      };
      document.addEventListener("pointerdown", onPointerDown, true);
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        this.closePopup();
        anchor.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown, true);
    (popup as any)._cmdDockCleanup = () => {
      popup.removeEventListener("mouseenter", onPopupEnter);
      popup.removeEventListener("mouseleave", onPopupLeave);
      if (onPointerDown) document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }

  private beginPopupItemDrag(event: PointerEvent, popup: HTMLElement, categoryId: string, from: number, sourceRow: HTMLElement): void {
    const startX = event.clientX;
    const startY = event.clientY;
    let moved = false;
    let targetRow: HTMLElement | null = null;
    let targetAfter = false;

    const clearIndicators = () => {
      popup
        .querySelectorAll(".cmd-dock-drop-before, .cmd-dock-drop-after, .cmd-dock-drop-target")
        .forEach((el) => el.classList.remove("cmd-dock-drop-before", "cmd-dock-drop-after", "cmd-dock-drop-target"));
    };

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!moved && Math.hypot(dx, dy) > 4) {
        moved = true;
        this.dragAction = { categoryId, from };
        this.clearHoverCloseTimer();
        sourceRow.classList.add("cmd-dock-dragging");
      }
      if (!moved) return;
      ev.preventDefault();
      const under = document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null;
      const row = under?.closest?.(".cmd-dock-popup-item") as HTMLElement | null;
      clearIndicators();
      if (row && row !== sourceRow && popup.contains(row)) {
        const rect = row.getBoundingClientRect();
        targetAfter = ev.clientY > rect.top + rect.height / 2;
        row.classList.add(targetAfter ? "cmd-dock-drop-after" : "cmd-dock-drop-before");
        targetRow = row;
      } else {
        targetRow = null;
      }
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove, true);
      window.removeEventListener("pointerup", onUp, true);
      window.removeEventListener("pointercancel", onUp, true);
      clearIndicators();
      sourceRow.classList.remove("cmd-dock-dragging");
      this.dragAction = null;
    };

    const onUp = (ev: PointerEvent) => {
      if (!moved) {
        cleanup();
        return;
      }
      ev.preventDefault();
      ev.stopPropagation();
      this.suppressClickUntil = performance.now() + 350;
      const row = targetRow;
      const after = targetAfter;
      cleanup();
      if (row && row !== sourceRow) {
        const targetIndex = Number(row.dataset.cmdDockIndex);
        if (Number.isFinite(targetIndex)) {
          const slot = after ? targetIndex + 1 : targetIndex;
          const to = slot - (from < slot ? 1 : 0);
          if (to !== from) {
            this.host.moveActionTo?.(categoryId, from, to);
            this.popupTemplateCache.delete(categoryId);
            this.popupCache.delete(categoryId);
          }
        }
      }
      this.closePopup();
    };

    window.addEventListener("pointermove", onMove, true);
    window.addEventListener("pointerup", onUp, true);
    window.addEventListener("pointercancel", onUp, true);
  }

  private getResolvedActions(category: Category): ResolvedAction[] {
    const cached = this.popupCache.get(category.id);
    if (cached) return cached;
    const resolved = category.actions.map((actionRef) => {
      const override = actionRef.icon?.trim();
      const lucide = override || resolveActionIcon(this.host.app, actionRef.ref);
      const svg = lucide ? undefined : resolveActionSvg(this.host.app, actionRef.ref);
      return {
        ref: actionRef.ref,
        alias: actionRef.alias,
        label: resolveActionLabel(this.host.app, actionRef.ref, actionRef.alias),
        icon: lucide || "terminal",
        svg,
        source: actionRef.ref.startsWith("ribbon:")
          ? getTranslator(this.host.getData().settings.language)("ribbon")
          : resolveActionSource(this.host.app, actionRef.ref),
      };
    });
    this.popupCache.set(category.id, resolved);
    return resolved;
  }

  private positionPopup(
    popup: HTMLElement,
    anchor: HTMLElement,
    side: "left" | "right",
    actionCount: number,
    cachedRect?: DOMRect
  ): void {
    const rect = cachedRect ?? anchor.getBoundingClientRect();
    const margin = 8;
    // Avoid a second forced layout: the popup has a fixed CSS width (320px).
    const popupWidth = Math.min(360, window.innerWidth - margin * 2);
    let left: number;
    if (side === "right") {
      left = rect.left - popupWidth - margin;
    } else {
      left = rect.right + margin;
    }
    left = Math.max(margin, Math.min(left, window.innerWidth - popupWidth - margin));
    const estimatedHeight = 24 + 64 + Math.min(actionCount, 12) * 46;
    let top = rect.top;
    top = Math.max(margin, Math.min(top, window.innerHeight - estimatedHeight - margin));
    popup.style.left = `${Math.round(left)}px`;
    popup.style.top = `${Math.round(top)}px`;
  }

  private scheduleHoverClose(): void {
    if (!this.host.getData().settings.openOnHover) return;
    this.clearHoverCloseTimer();
    this.hoverCloseTimer = window.setTimeout(() => {
      this.hoverCloseTimer = null;
      if (!this.popupEl || this.dragAction) return;
      if (this.popupEl.matches(":hover") || this.popupAnchor?.matches(":hover")) return;
      this.closePopup();
    }, 120);
  }

  private clearHoverOpenTimer(): void {
    if (this.hoverOpenTimer !== null) {
      window.clearTimeout(this.hoverOpenTimer);
      this.hoverOpenTimer = null;
    }
  }

  private clearHoverCloseTimer(): void {
    if (this.hoverCloseTimer !== null) {
      window.clearTimeout(this.hoverCloseTimer);
      this.hoverCloseTimer = null;
    }
  }

  private clearHoverTimers(): void {
    this.clearHoverOpenTimer();
    this.clearHoverCloseTimer();
  }

  private closePopup(): void {
    if (this.hoverOpenTimer !== null) {
      window.clearTimeout(this.hoverOpenTimer);
      this.hoverOpenTimer = null;
    }
    this.popupAnchor?.classList.remove("cmd-dock-active");
    if (!this.popupEl) {
      this.popupAnchor = null;
      return;
    }
    const cleanup = (this.popupEl as any)._cmdDockCleanup;
    if (typeof cleanup === "function") cleanup();
    this.popupEl.remove();
    this.popupEl = null;
    this.popupAnchor = null;
  }
}
