import { App, Modal, Notice, PluginSettingTab, Setting, setIcon } from "obsidian";
import { DockData, Category, normalizeData } from "./types";
import { resolveActionIcon, resolveActionLabel, resolveActionSource, resolveActionSvg } from "./actions";
import { ActionPickerModal } from "./picker";
import { getTranslator, Translator } from "./i18n";

export interface SettingsHost {
  app: App;
  data: DockData;
  save(): void;
  refreshRenderer(): void;
  createCategory(): Category;
  deleteCategory(id: string): void;
  moveCategory(id: string, direction: -1 | 1): void;
  addAction(categoryId: string, ref: string): boolean;
  removeAction(categoryId: string, index: number): void;
  moveAction(categoryId: string, index: number, direction: -1 | 1): void;
  moveActionTo(categoryId: string, from: number, to: number): void;
  replaceData(data: DockData): void;
}

class ImportConfigModal extends Modal {
  constructor(
    app: App,
    private readonly onImport: (data: DockData) => void,
    private readonly t: Translator
  ) {
    super(app);
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.addClass("cmd-dock-import-modal");
    contentEl.createEl("h2", { text: this.t("importTitle") });
    contentEl.createEl("p", { text: this.t("importHelp") });
    const textarea = contentEl.createEl("textarea", {
      cls: "cmd-dock-import-textarea",
      attr: { placeholder: '{ "schemaVersion": 1, "categories": [], "settings": {} }' },
    });
    const errorEl = contentEl.createDiv({ cls: "cmd-dock-import-error" });
    const btn = contentEl.createEl("button", { text: this.t("importButton"), cls: "mod-cta" });
    btn.addEventListener("click", () => {
      try {
        const parsed = JSON.parse(textarea.value);
        const data = normalizeData(parsed);
        this.onImport(data);
        this.close();
      } catch (e) {
        errorEl.setText(this.t("invalidJson", { message: e instanceof Error ? e.message : String(e) }));
      }
    });
  }

  onClose(): void {
    this.contentEl.empty();
  }
}

export class CommandDockSettingTab extends PluginSettingTab {
  private dragState: { categoryId: string; index: number } | null = null;

  constructor(
    app: App,
    private readonly host: SettingsHost
  ) {
    super(app, host as any);
  }

  private get t(): Translator {
    return getTranslator(this.host.data.settings.language);
  }

  private findScrollParent(el: HTMLElement): HTMLElement | null {
    let node: HTMLElement | null = el;
    const win = el.ownerDocument.defaultView;
    while (node) {
      const style = win ? win.getComputedStyle(node) : null;
      const overflowY = style?.overflowY || "";
      if ((overflowY === "auto" || overflowY === "scroll") && node.scrollHeight > node.clientHeight) return node;
      node = node.parentElement;
    }
    return (el.closest(".vertical-tab-content") as HTMLElement | null) ?? null;
  }

  display(): void {
    const { containerEl } = this;
    const t = this.t;
    this.dragState = null;
    const scrollParent = this.findScrollParent(containerEl);
    const scrollTop = scrollParent?.scrollTop ?? containerEl.scrollTop ?? 0;
    const selfScrollTop = containerEl.scrollTop || 0;
    const win = containerEl.ownerDocument.defaultView;
    const winScroll = win?.scrollY ?? 0;

    containerEl.empty();
    containerEl.addClass("cmd-dock-settings");
    containerEl.createEl("h2", { text: "Command Dock" });
    containerEl.createEl("p", { cls: "cmd-dock-settings-intro", text: t("intro") });

    this.renderGeneral(containerEl);
    this.renderCategories(containerEl);
    this.renderLooseItems(containerEl);
    this.renderImportExport(containerEl);
    this.renderAbout(containerEl);

    // Keep the user's scroll position after a re-render (reorder, icon change…).
    const restore = () => {
      if (scrollParent && scrollParent.isConnected) scrollParent.scrollTop = scrollTop;
      if (containerEl === scrollParent && containerEl.isConnected) containerEl.scrollTop = scrollTop;
      if (win) win.scrollTo(win.scrollX, winScroll);
    };
    restore();
    if (win && typeof win.requestAnimationFrame === "function") {
      win.requestAnimationFrame(restore);
    }
    win?.setTimeout(restore, 0);
    win?.setTimeout(restore, 40);
    win?.setTimeout(restore, 160);
  }

  private renderLooseItems(containerEl: HTMLElement): void {
    const t = this.t;
    const doc = this.app.workspace.containerEl.ownerDocument;
    const liveLabels = new Set<string>();
    doc
      .querySelectorAll<HTMLElement>(
        ".workspace-ribbon > .side-dock-actions > .side-dock-ribbon-action, .workspace-ribbon > .side-dock-actions > .workspace-ribbon-action"
      )
      .forEach((el) => {
        if (el.classList.contains("cmd-dock-group-btn") || el.classList.contains("cmd-dock-placeholder")) return;
        const label = el.getAttribute("aria-label") || el.getAttribute("data-original-label") || "";
        if (label) liveLabels.add(label);
      });

    const data = this.host.data;
    const stored = data.settings.looseOrder ?? [];
    const disabledList = data.settings.looseDisabled ?? [];
    const disabledSet = new Set(disabledList);
    const labels: string[] = [];
    const seen = new Set<string>();
    for (const label of [...stored, ...disabledList, ...Array.from(liveLabels)]) {
      if (!label || seen.has(label)) continue;
      seen.add(label);
      labels.push(label);
    }

    containerEl.createEl("h3", { text: t("looseItems") });
    containerEl.createEl("p", { cls: "cmd-dock-settings-hint", text: t("looseItemsDesc") });
    if (labels.length === 0) {
      containerEl.createDiv({ cls: "cmd-dock-settings-empty", text: t("noLooseItems") });
      return;
    }

    const ordered = [
      ...stored.filter((label) => labels.includes(label)),
      ...labels.filter((label) => !stored.includes(label)),
    ];
    const wrap = containerEl.createDiv({ cls: "cmd-dock-actions cmd-dock-loose-list" });
    ordered.forEach((label, index) => {
      const row = wrap.createDiv({ cls: "cmd-dock-action-row cmd-dock-loose-row" });
      row.dataset.cmdDockLooseIndex = String(index);
      const isDisabled = disabledSet.has(label);
      const isUnavailable = !liveLabels.has(label);
      if (isDisabled || isUnavailable) row.classList.add("is-disabled");
      const handle = row.createSpan({
        cls: "cmd-dock-drag-handle",
        attr: { title: t("dragReorder"), "aria-label": t("dragReorder") },
      });
      setIcon(handle, "grip-vertical");
      handle.addEventListener("pointerdown", (event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        this.beginLooseDrag(event, index, row, wrap, ordered);
      });
      row.addEventListener("pointerdown", (event) => {
        if (event.button !== 0) return;
        const target = event.target as HTMLElement | null;
        if (target?.closest?.("input, button, select, a")) return;
        this.beginLooseDrag(event, index, row, wrap, ordered);
      });
      row.createSpan({ cls: "cmd-dock-action-index", text: String(index + 1) });
      const check = row.createEl("input", {
        type: "checkbox",
        cls: "cmd-dock-loose-check",
        attr: { title: t("looseEnable"), "aria-label": t("looseEnable") },
      });
      check.checked = !isDisabled;
      check.addEventListener("change", () => {
        const set = new Set(this.host.data.settings.looseDisabled ?? []);
        if (check.checked) set.delete(label);
        else set.add(label);
        this.host.data.settings.looseDisabled = Array.from(set);
        this.host.save();
        this.host.refreshRenderer();
        this.display();
      });
      const iconEl = row.createSpan({ cls: "cmd-dock-action-icon" });
      const looseIcon = resolveActionIcon(this.app, `ribbon:${label}`);
      if (looseIcon) setIcon(iconEl, looseIcon);
      else {
        const looseSvg = resolveActionSvg(this.app, `ribbon:${label}`);
        if (looseSvg) iconEl.innerHTML = looseSvg;
        else setIcon(iconEl, "terminal");
      }
      const meta = row.createDiv({ cls: "cmd-dock-action-meta" });
      meta.createSpan({ cls: "cmd-dock-action-label", text: label });
      meta.createSpan({
        cls: "cmd-dock-action-ref",
        text: isUnavailable ? "indisponible" : `ribbon:${label}`,
      });
      const btns = row.createDiv({ cls: "cmd-dock-action-btns" });
      const mk = (name: string, iconName: string, disabled: boolean, fn: () => void) => {
        const b = btns.createEl("button", {
          cls: "cmd-dock-icon-btn",
          attr: { "aria-label": name, title: name, type: "button" },
        });
        setIcon(b, iconName);
        if (disabled) b.setAttribute("disabled", "true");
        b.addEventListener("click", (e) => {
          e.preventDefault();
          if (disabled) return;
          fn();
        });
      };
      const move = (delta: -1 | 1) => {
        const next = [...ordered];
        const target = index + delta;
        if (target < 0 || target >= next.length) return;
        [next[index], next[target]] = [next[target], next[index]];
        this.host.data.settings.looseOrder = next;
        this.host.save();
        this.host.refreshRenderer();
        this.display();
      };
      mk(t("moveUp"), "arrow-up", index === 0, () => move(-1));
      mk(t("moveDown"), "arrow-down", index === ordered.length - 1, () => move(1));
    });
  }

  private renderGeneral(containerEl: HTMLElement): void {
    const data = this.host.data;
    const t = this.t;
    new Setting(containerEl).setName(t("enable")).addToggle((toggle) =>
      toggle.setValue(data.settings.enabled).onChange((value) => {
        data.settings.enabled = value;
        this.host.save();
        this.host.refreshRenderer();
      })
    );

    new Setting(containerEl)
      .setName(t("language"))
      .setDesc(t("languageDesc"))
      .addDropdown((dropdown) => {
        dropdown.addOption("auto", t("langAuto"));
        dropdown.addOption("en", t("langEn"));
        dropdown.addOption("fr", t("langFr"));
        dropdown.addOption("de", t("langDe"));
        dropdown.setValue(data.settings.language);
        dropdown.onChange((value) => {
          data.settings.language = value as DockData["settings"]["language"];
          this.host.save();
          this.host.refreshRenderer();
          this.display();
        });
      });

    new Setting(containerEl)
      .setName(t("hideAssigned"))
      .setDesc(t("hideAssignedDesc"))
      .addToggle((toggle) =>
        toggle.setValue(data.settings.hideAssignedIcons).onChange((value) => {
          data.settings.hideAssignedIcons = value;
          this.host.save();
          this.host.refreshRenderer();
        })
      );
    new Setting(containerEl)
      .setName(t("openOnHover"))
      .setDesc(t("openOnHoverDesc"))
      .addToggle((toggle) =>
        toggle.setValue(data.settings.openOnHover).onChange((value) => {
          data.settings.openOnHover = value;
          this.host.save();
          this.host.refreshRenderer();
        })
      );
  }

  private renderCategories(containerEl: HTMLElement): void {
    const data = this.host.data;
    const t = this.t;
    containerEl.createEl("h3", { text: t("categories") });
    const toolbar = containerEl.createDiv({ cls: "cmd-dock-settings-toolbar" });
    const addBtn = toolbar.createEl("button", { text: t("newCategory"), cls: "mod-cta" });
    addBtn.addEventListener("click", () => {
      this.host.createCategory();
      this.display();
    });

    const categories = [...data.categories].sort((a, b) => a.order - b.order);
    if (categories.length === 0) {
      containerEl.createDiv({ cls: "cmd-dock-settings-empty", text: t("noCategories") });
      return;
    }

    for (const category of categories) {
      this.renderCategory(containerEl, category);
    }
  }

  private renderCategory(containerEl: HTMLElement, category: Category): void {
    const data = this.host.data;
    const t = this.t;
    const card = containerEl.createDiv({ cls: "cmd-dock-cat-card" });
    card.dataset.cmdDockCat = category.id;
    if (category.color) card.style.setProperty("--cmd-dock-cat-color", category.color);

    const header = card.createDiv({ cls: "cmd-dock-cat-header" });
    const preview = header.createDiv({ cls: "cmd-dock-cat-preview" });
    if (category.color) preview.style.color = category.color;
    setIcon(preview, category.icon?.trim() || "layers");
    header.createSpan({
      cls: "cmd-dock-cat-count",
      text: `${category.actions.length}`,
      attr: { title: `${category.actions.length} ${t("categories").toLowerCase()}` },
    });

    const nameInput = header.createEl("input", {
      type: "text",
      cls: "cmd-dock-cat-name",
      attr: { placeholder: t("categoryName"), "aria-label": t("categoryNameAria") },
    });
    nameInput.value = category.name;
    nameInput.addEventListener("input", () => {
      category.name = nameInput.value.trim() || t("categoryFallback");
      this.host.save();
      this.host.refreshRenderer();
    });

    const iconInput = header.createEl("input", {
      type: "text",
      cls: "cmd-dock-cat-icon",
      attr: { placeholder: t("iconPlaceholder"), "aria-label": t("iconAria") },
    });
    iconInput.value = category.icon;
    iconInput.addEventListener("input", () => {
      category.icon = iconInput.value.trim();
      preview.empty();
      setIcon(preview, category.icon || "layers");
      this.host.save();
      this.host.refreshRenderer();
    });

    const colorInput = header.createEl("input", {
      type: "text",
      cls: "cmd-dock-cat-color",
      attr: { placeholder: t("colorPlaceholder"), "aria-label": t("colorAria") },
    });
    colorInput.value = category.color;
    colorInput.addEventListener("input", () => {
      category.color = colorInput.value.trim();
      preview.style.color = category.color;
      if (category.color) card.style.setProperty("--cmd-dock-cat-color", category.color);
      else card.style.removeProperty("--cmd-dock-cat-color");
      this.host.save();
      this.host.refreshRenderer();
    });

    const sideSelect = header.createEl("select", {
      cls: "cmd-dock-cat-side",
      attr: { "aria-label": t("sideAria") },
    });
    for (const side of ["left", "right"] as const) {
      const option = sideSelect.createEl("option", {
        value: side,
        text: side === "left" ? t("sideLeft") : t("sideRight"),
      });
      if (category.side === side) option.selected = true;
    }
    sideSelect.addEventListener("change", () => {
      category.side = sideSelect.value === "right" ? "right" : "left";
      this.host.save();
      this.host.refreshRenderer();
    });

    const iconBtn = (label: string, iconName: string, onClick: () => void, cls = "") => {
      const b = header.createEl("button", {
        cls: `cmd-dock-icon-btn ${cls}`.trim(),
        attr: { "aria-label": label, title: label, type: "button" },
      });
      setIcon(b, iconName);
      b.addEventListener("click", (e) => {
        e.preventDefault();
        onClick();
      });
      return b;
    };

    iconBtn(t("moveUp"), "arrow-up", () => {
      this.host.moveCategory(category.id, -1);
      this.display();
    });
    iconBtn(t("moveDown"), "arrow-down", () => {
      this.host.moveCategory(category.id, 1);
      this.display();
    });
    iconBtn(
      t("deleteCategory"),
      "trash-2",
      () => {
        if (!window.confirm(t("deleteCategoryConfirm", { name: category.name }))) return;
        this.host.deleteCategory(category.id);
        this.display();
      },
      "mod-warning"
    );

    const actionsWrap = card.createDiv({ cls: "cmd-dock-actions" });
    if (category.actions.length === 0) {
      actionsWrap.createDiv({ cls: "cmd-dock-actions-empty", text: t("noActions") });
    } else {
      category.actions.forEach((action, index) => {
        const row = actionsWrap.createDiv({ cls: "cmd-dock-action-row" });
        row.setAttribute("title", action.ref);
        row.dataset.cmdDockIndex = String(index);
        const handle = row.createSpan({
          cls: "cmd-dock-drag-handle",
          attr: { title: t("dragReorder"), "aria-label": t("dragReorder") },
        });
        setIcon(handle, "grip-vertical");
        handle.addEventListener("pointerdown", (event) => {
          if (event.button !== 0) return;
          event.preventDefault();
          this.beginActionDrag(event, category.id, index, row, actionsWrap);
        });
        row.addEventListener("pointerdown", (event) => {
          if (event.button !== 0) return;
          const target = event.target as HTMLElement | null;
          if (target?.closest?.("input, button, select, a")) return;
          this.beginActionDrag(event, category.id, index, row, actionsWrap);
        });
        row.createSpan({ cls: "cmd-dock-action-index", text: String(index + 1) });
        const actionIcon = row.createSpan({ cls: "cmd-dock-action-icon" });
        const overrideIcon = action.icon?.trim();
        const resolvedIcon = overrideIcon || resolveActionIcon(this.app, action.ref);
        const renderActionIcon = (iconName?: string) => {
          actionIcon.empty();
          if (iconName) {
            setIcon(actionIcon, iconName);
            return;
          }
          const svg = resolveActionSvg(this.app, action.ref);
          if (svg) actionIcon.innerHTML = svg;
          else setIcon(actionIcon, "terminal");
        };
        renderActionIcon(resolvedIcon);
        const metaWrap = row.createDiv({ cls: "cmd-dock-action-meta" });
        const label = resolveActionLabel(this.app, action.ref, action.alias);
        metaWrap.createSpan({ cls: "cmd-dock-action-label", text: label });
        const source = action.ref.startsWith("ribbon:") ? t("ribbon") : resolveActionSource(this.app, action.ref);
        const refShort = action.ref.replace(/^command:/, "").replace(/^ribbon:/, "");
        metaWrap.createSpan({
          cls: "cmd-dock-action-ref",
          text: source ? `${source} · ${refShort}` : refShort,
        });
        const iconInput = row.createEl("input", {
          type: "text",
          cls: "cmd-dock-action-icon-input",
          attr: {
            placeholder: resolvedIcon || t("customIconPlaceholder"),
            title: t("customIconTitle"),
            "aria-label": t("actionIconAria"),
          },
        });
        iconInput.value = action.icon || "";
        iconInput.addEventListener("input", () => {
          action.icon = iconInput.value.trim() || undefined;
          const nextIcon = action.icon?.trim() || resolveActionIcon(this.app, action.ref);
          renderActionIcon(nextIcon);
          iconInput.placeholder = nextIcon || t("customIconPlaceholder");
          this.host.save();
          this.host.refreshRenderer();
        });
        const rowBtns = row.createDiv({ cls: "cmd-dock-action-btns" });
        const mk = (name: string, iconName: string, fn: () => void, extra = "") => {
          const b = rowBtns.createEl("button", {
            cls: `cmd-dock-icon-btn ${extra}`.trim(),
            attr: { "aria-label": name, title: name, type: "button" },
          });
          setIcon(b, iconName);
          b.addEventListener("click", (e) => {
            e.preventDefault();
            fn();
          });
        };
        mk(t("moveUp"), "arrow-up", () => {
          this.host.moveAction(category.id, index, -1);
          this.display();
        });
        mk(t("moveDown"), "arrow-down", () => {
          this.host.moveAction(category.id, index, 1);
          this.display();
        });
        mk(
          t("removeAction"),
          "x",
          () => {
            this.host.removeAction(category.id, index);
            this.display();
          },
          "mod-warning"
        );
      });
    }

    const addActionBtn = card.createEl("button", { text: t("addAction"), cls: "cmd-dock-add-action" });
    addActionBtn.addEventListener("click", () => {
      const picker = new ActionPickerModal(this.app, this.host as any, category.id);
      const originalClose = picker.onClose.bind(picker);
      picker.onClose = () => {
        originalClose();
        this.display();
      };
      picker.open();
    });
  }

  private beginLooseDrag(
    event: PointerEvent,
    from: number,
    row: HTMLElement,
    wrap: HTMLElement,
    ordered: string[]
  ): void {
    const startX = event.clientX;
    const startY = event.clientY;
    let moved = false;
    let targetRow: HTMLElement | null = null;
    let targetAfter = false;

    const clearIndicators = () => {
      wrap
        .querySelectorAll(".cmd-dock-drop-before, .cmd-dock-drop-after, .cmd-dock-drop-target")
        .forEach((el) => el.classList.remove("cmd-dock-drop-before", "cmd-dock-drop-after", "cmd-dock-drop-target"));
    };

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!moved && Math.hypot(dx, dy) > 4) {
        moved = true;
        row.classList.add("cmd-dock-dragging");
      }
      if (!moved) return;
      ev.preventDefault();
      const under = this.containerEl.ownerDocument.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null;
      const target = under?.closest?.(".cmd-dock-loose-row") as HTMLElement | null;
      clearIndicators();
      if (target && target !== row && target.parentElement === wrap) {
        const rect = target.getBoundingClientRect();
        targetAfter = ev.clientY > rect.top + rect.height / 2;
        target.classList.add(targetAfter ? "cmd-dock-drop-after" : "cmd-dock-drop-before");
        targetRow = target;
      } else {
        targetRow = null;
      }
    };

    const cleanup = () => {
      const win = this.containerEl.ownerDocument.defaultView ?? window;
      win.removeEventListener("pointermove", onMove, true);
      win.removeEventListener("pointerup", onUp, true);
      win.removeEventListener("pointercancel", onUp, true);
      clearIndicators();
      row.classList.remove("cmd-dock-dragging");
    };

    const onUp = (ev: PointerEvent) => {
      if (!moved) {
        cleanup();
        return;
      }
      ev.preventDefault();
      ev.stopPropagation();
      const target = targetRow;
      const after = targetAfter;
      cleanup();
      if (target && target !== row) {
        const targetIndex = Number(target.dataset.cmdDockLooseIndex);
        if (Number.isFinite(targetIndex)) {
          const slot = after ? targetIndex + 1 : targetIndex;
          const to = slot - (from < slot ? 1 : 0);
          if (to !== from) {
            const next = [...ordered];
            const [movedLabel] = next.splice(from, 1);
            next.splice(to, 0, movedLabel);
            this.host.data.settings.looseOrder = next;
            this.host.save();
            this.host.refreshRenderer();
            this.display();
          }
        }
      }
    };

    const win = this.containerEl.ownerDocument.defaultView ?? window;
    win.addEventListener("pointermove", onMove, true);
    win.addEventListener("pointerup", onUp, true);
    win.addEventListener("pointercancel", onUp, true);
  }

  private beginActionDrag(
    event: PointerEvent,
    categoryId: string,
    from: number,
    row: HTMLElement,
    actionsWrap: HTMLElement
  ): void {
    const startX = event.clientX;
    const startY = event.clientY;
    let moved = false;
    let targetRow: HTMLElement | null = null;
    let targetAfter = false;

    const clearIndicators = () => {
      actionsWrap
        .querySelectorAll(".cmd-dock-drop-before, .cmd-dock-drop-after, .cmd-dock-drop-target")
        .forEach((el) => el.classList.remove("cmd-dock-drop-before", "cmd-dock-drop-after", "cmd-dock-drop-target"));
    };

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!moved && Math.hypot(dx, dy) > 4) {
        moved = true;
        row.classList.add("cmd-dock-dragging");
      }
      if (!moved) return;
      ev.preventDefault();
      const under = this.containerEl.ownerDocument.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null;
      const target = under?.closest?.(".cmd-dock-action-row") as HTMLElement | null;
      clearIndicators();
      if (target && target !== row && target.parentElement === actionsWrap) {
        const rect = target.getBoundingClientRect();
        targetAfter = ev.clientY > rect.top + rect.height / 2;
        target.classList.add(targetAfter ? "cmd-dock-drop-after" : "cmd-dock-drop-before");
        targetRow = target;
      } else {
        targetRow = null;
      }
    };

    const cleanup = () => {
      const win = this.containerEl.ownerDocument.defaultView ?? window;
      win.removeEventListener("pointermove", onMove, true);
      win.removeEventListener("pointerup", onUp, true);
      win.removeEventListener("pointercancel", onUp, true);
      clearIndicators();
      row.classList.remove("cmd-dock-dragging");
    };

    const onUp = (ev: PointerEvent) => {
      if (!moved) {
        cleanup();
        return;
      }
      ev.preventDefault();
      ev.stopPropagation();
      const target = targetRow;
      const after = targetAfter;
      cleanup();
      if (target && target !== row) {
        const targetIndex = Number(target.dataset.cmdDockIndex);
        if (Number.isFinite(targetIndex)) {
          const slot = after ? targetIndex + 1 : targetIndex;
          const to = slot - (from < slot ? 1 : 0);
          if (to !== from) {
            this.host.moveActionTo(categoryId, from, to);
            this.display();
          }
        }
      }
    };

    const win = this.containerEl.ownerDocument.defaultView ?? window;
    win.addEventListener("pointermove", onMove, true);
    win.addEventListener("pointerup", onUp, true);
    win.addEventListener("pointercancel", onUp, true);
  }

  private renderImportExport(containerEl: HTMLElement): void {
    const t = this.t;
    containerEl.createEl("h3", { text: t("importExport") });
    const toolbar = containerEl.createDiv({ cls: "cmd-dock-settings-toolbar" });

    const exportBtn = toolbar.createEl("button", { text: t("exportConfig") });
    exportBtn.addEventListener("click", () => {
      const json = JSON.stringify(this.host.data, null, 2);
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "command-dock-config.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      new Notice(t("exportedNotice"));
    });

    const importBtn = toolbar.createEl("button", { text: t("importConfig") });
    importBtn.addEventListener("click", () => {
      const modal = new ImportConfigModal(
        this.app,
        (data) => {
          this.host.replaceData(data);
          this.host.refreshRenderer();
          this.display();
          new Notice(t("importedNotice"));
        },
        t
      );
      modal.open();
    });

    const resetBtn = toolbar.createEl("button", { text: t("resetAll"), cls: "mod-warning" });
    resetBtn.addEventListener("click", () => {
      if (!window.confirm(t("resetConfirm"))) return;
      this.host.replaceData(
        normalizeData({ schemaVersion: 1, categories: [], settings: this.host.data.settings })
      );
      this.host.refreshRenderer();
      this.display();
    });
  }

  private renderAbout(containerEl: HTMLElement): void {
    const t = this.t;
    containerEl.createEl("h3", { text: t("about") });
    const card = containerEl.createDiv({ cls: "cmd-dock-about" });
    const version =
      (this.app as any).plugins?.plugins?.["command-dock"]?.manifest?.version || "0.1.0";
    card.createEl("p", { cls: "cmd-dock-about-text", text: t("aboutText", { version }) });

    const links = card.createDiv({ cls: "cmd-dock-about-links" });
    const addLink = (label: string, iconName: string, url: string) => {
      const link = links.createEl("a", {
        cls: "cmd-dock-about-link",
        attr: { href: url, rel: "noopener noreferrer" },
      });
      const iconEl = link.createSpan({ cls: "cmd-dock-about-link-icon" });
      setIcon(iconEl, iconName);
      link.createSpan({ cls: "cmd-dock-about-link-label", text: label });
      link.addEventListener("click", (event) => {
        event.preventDefault();
        window.open(url, "_blank");
      });
    };

    addLink(t("linkGithub"), "code", "https://github.com/2jly/command-dock");
    addLink(t("linkBug"), "bug", "https://github.com/2jly/command-dock/issues/new");
    addLink(t("linkIssues"), "message-circle", "https://github.com/2jly/command-dock/issues");
    addLink(t("linkReadme"), "book-open", "https://github.com/2jly/command-dock#readme");

    const meta = card.createDiv({ cls: "cmd-dock-about-meta" });
    meta.createSpan({ text: t("license") });
    meta.createSpan({ cls: "cmd-dock-about-dot", text: "·" });
    meta.createSpan({ text: t("author") });
    meta.createSpan({ cls: "cmd-dock-about-dot", text: "·" });
    meta.createSpan({ text: "© 2026" });
  }
}
