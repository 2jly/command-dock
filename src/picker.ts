import { App, Modal, setIcon } from "obsidian";
import { collectActions, DockAction, normalizeName } from "./actions";
import { Category } from "./types";

export interface ActionPickerHost {
  app: App;
  data: { categories: Category[] };
  addAction(categoryId: string, ref: string): boolean;
}

export class ActionPickerModal extends Modal {
  private search = "";
  private listEl: HTMLElement | null = null;
  private countEl: HTMLElement | null = null;
  private actions: DockAction[] = [];
  private readonly selected = new Set<string>();

  constructor(
    app: App,
    private readonly host: ActionPickerHost,
    private readonly categoryId: string
  ) {
    super(app);
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.addClass("cmd-dock-picker");
    const category = this.host.data.categories.find((c) => c.id === this.categoryId);
    contentEl.createEl("h2", { text: `Ajouter une action — ${category?.name ?? "Catégorie"}` });

    const searchWrap = contentEl.createDiv({ cls: "cmd-dock-picker-search" });
    const input = searchWrap.createEl("input", {
      type: "search",
      placeholder: "Rechercher une commande ou un bouton du ruban…",
      attr: { "aria-label": "Rechercher une action" },
    });
    this.countEl = searchWrap.createSpan({ cls: "cmd-dock-picker-count" });
    input.addEventListener("input", () => {
      this.search = input.value;
      this.renderList();
    });

    this.actions = collectActions(this.app, "command-dock");
    for (const cat of this.host.data.categories) {
      if (cat.id === this.categoryId) continue;
      for (const a of cat.actions) this.selected.add(a.ref);
    }
    for (const a of category?.actions ?? []) this.selected.add(a.ref);

    this.listEl = contentEl.createDiv({ cls: "cmd-dock-picker-list" });
    this.renderList();
    window.setTimeout(() => input.focus(), 0);
  }

  private renderList(): void {
    const list = this.listEl;
    if (!list) return;
    list.empty();
    const query = normalizeName(this.search);
    const filtered = this.actions.filter((action) => {
      if (!query) return true;
      const haystack = normalizeName(`${action.name} ${action.ref} ${action.pluginLabel}`);
      return query.split(/\s+/).every((token) => haystack.includes(token));
    });
    if (this.countEl) this.countEl.setText(`${filtered.length} action(s)`);

    const limit = 300;
    const shown = filtered.slice(0, limit);
    for (const action of shown) {
      const item = list.createEl("button", { cls: "cmd-dock-picker-item", attr: { type: "button" } });
      const iconEl = item.createSpan({ cls: "cmd-dock-picker-icon" });
      setIcon(iconEl, action.icon || "terminal");
      const meta = item.createDiv({ cls: "cmd-dock-picker-meta" });
      meta.createSpan({ cls: "cmd-dock-picker-name", text: action.name });
      meta.createSpan({ cls: "cmd-dock-picker-plugin", text: `${action.pluginLabel} · ${action.ref}` });
      const already = this.selected.has(action.ref);
      if (already) item.addClass("cmd-dock-picker-item-selected");
      const badge = item.createSpan({ cls: "cmd-dock-picker-badge" });
      badge.setText(already ? "Déjà ajouté" : "Ajouter");
      item.addEventListener("click", () => {
        if (this.selected.has(action.ref)) return;
        const ok = this.host.addAction(this.categoryId, action.ref);
        if (ok) {
          this.selected.add(action.ref);
          item.addClass("cmd-dock-picker-item-selected");
          badge.setText("Ajouté");
          item.classList.add("cmd-dock-picker-item-flash");
          window.setTimeout(() => item.classList.remove("cmd-dock-picker-item-flash"), 500);
        }
      });
    }
    if (filtered.length > limit) {
      list.createDiv({
        cls: "cmd-dock-picker-more",
        text: `… ${filtered.length - limit} autres résultats — affine la recherche.`,
      });
    }
    if (filtered.length === 0) {
      list.createDiv({ cls: "cmd-dock-picker-empty", text: "Aucune action trouvée." });
    }
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
