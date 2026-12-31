import { App, Modal, Notice, PluginSettingTab, Setting, setIcon } from "obsidian";
import { DockData, Category, normalizeData } from "./types";
import { resolveActionIcon, resolveActionLabel, resolveActionSource, resolveActionSvg } from "./actions";
import { ActionPickerModal } from "./picker";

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
  replaceData(data: DockData): void;
}

class ImportConfigModal extends Modal {
  constructor(
    app: App,
    private readonly onImport: (data: DockData) => void
  ) {
    super(app);
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.addClass("cmd-dock-import-modal");
    contentEl.createEl("h2", { text: "Importer une configuration Command Dock" });
    contentEl.createEl("p", { text: "Colle ici le JSON exporté, puis clique sur Importer." });
    const textarea = contentEl.createEl("textarea", {
      cls: "cmd-dock-import-textarea",
      attr: { placeholder: '{ "schemaVersion": 1, "categories": [], "settings": {} }' },
    });
    const errorEl = contentEl.createDiv({ cls: "cmd-dock-import-error" });
    const btn = contentEl.createEl("button", { text: "Importer", cls: "mod-cta" });
    btn.addEventListener("click", () => {
      try {
        const parsed = JSON.parse(textarea.value);
        const data = normalizeData(parsed);
        this.onImport(data);
        this.close();
      } catch (e) {
        errorEl.setText(`JSON invalide : ${e instanceof Error ? e.message : String(e)}`);
      }
    });
  }

  onClose(): void {
    this.contentEl.empty();
  }
}

export class CommandDockSettingTab extends PluginSettingTab {
  constructor(
    app: App,
    private readonly host: SettingsHost
  ) {
    super(app, host as any);
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.addClass("cmd-dock-settings");
    containerEl.createEl("h2", { text: "Command Dock" });
    containerEl.createEl("p", {
      cls: "cmd-dock-settings-intro",
      text: "Regroupe des commandes Obsidian et des boutons du ruban dans des catégories affichées dans la sidebar. Configuration stockée par vault, exportable/importable.",
    });

    this.renderGeneral(containerEl);
    this.renderCategories(containerEl);
    this.renderImportExport(containerEl);
    this.renderAbout(containerEl);
  }

  private renderAbout(containerEl: HTMLElement): void {
    containerEl.createEl("h3", { text: "À propos" });
    const card = containerEl.createDiv({ cls: "cmd-dock-about" });
    const version =
      (this.app as any).plugins?.plugins?.["command-dock"]?.manifest?.version || "0.1.0";
    card.createEl("p", {
      cls: "cmd-dock-about-text",
      text: `Command Dock v${version} — regroupe les commandes et boutons du ruban dans des catégories configurables de la sidebar. Projet open source, configuré par vault.`,
    });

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

    addLink("GitHub", "code", "https://github.com/2jly/command-dock");
    addLink("Signaler un bug", "bug", "https://github.com/2jly/command-dock/issues/new");
    addLink("Issues / suggestions", "message-circle", "https://github.com/2jly/command-dock/issues");
    addLink("Documentation (README)", "book-open", "https://github.com/2jly/command-dock#readme");

    const meta = card.createDiv({ cls: "cmd-dock-about-meta" });
    meta.createSpan({ text: "Licence MIT" });
    meta.createSpan({ cls: "cmd-dock-about-dot", text: "·" });
    meta.createSpan({ text: "Auteur : 2jly" });
    meta.createSpan({ cls: "cmd-dock-about-dot", text: "·" });
    meta.createSpan({ text: "© 2026" });
  }

  private renderGeneral(containerEl: HTMLElement): void {
    const data = this.host.data;
    new Setting(containerEl).setName("Activer Command Dock").addToggle((toggle) =>
      toggle.setValue(data.settings.enabled).onChange((value) => {
        data.settings.enabled = value;
        this.host.save();
        this.host.refreshRenderer();
      })
    );
    new Setting(containerEl)
      .setName("Masquer les icônes d'origine assignées")
      .setDesc("Les boutons du ruban reconnus comme une action d'une catégorie sont masqués. Les actions non résolues restent visibles.")
      .addToggle((toggle) =>
        toggle.setValue(data.settings.hideAssignedIcons).onChange((value) => {
          data.settings.hideAssignedIcons = value;
          this.host.save();
          this.host.refreshRenderer();
        })
      );
    new Setting(containerEl)
      .setName("Ouvrir les catégories au survol")
      .setDesc("Passer la souris sur un bouton de catégorie ouvre le popup après un court délai. Désactivé : le popup s'ouvre au clic.")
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
    containerEl.createEl("h3", { text: "Catégories" });
    const toolbar = containerEl.createDiv({ cls: "cmd-dock-settings-toolbar" });
    const addBtn = toolbar.createEl("button", { text: "＋ Nouvelle catégorie", cls: "mod-cta" });
    addBtn.addEventListener("click", () => {
      this.host.createCategory();
      this.display();
    });

    const categories = [...data.categories].sort((a, b) => a.order - b.order);
    if (categories.length === 0) {
      containerEl.createDiv({
        cls: "cmd-dock-settings-empty",
        text: "Aucune catégorie. Crée une catégorie puis ajoute des actions (commandes ou boutons du ruban).",
      });
      return;
    }

    for (const category of categories) {
      this.renderCategory(containerEl, category);
    }
  }

  private renderCategory(containerEl: HTMLElement, category: Category): void {
    const data = this.host.data;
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
      attr: { title: `${category.actions.length} action(s)` },
    });

    const nameInput = header.createEl("input", {
      type: "text",
      cls: "cmd-dock-cat-name",
      attr: { placeholder: "Nom de la catégorie", "aria-label": "Nom de la catégorie" },
    });
    nameInput.value = category.name;
    nameInput.addEventListener("input", () => {
      category.name = nameInput.value.trim() || "Catégorie";
      this.host.save();
      this.host.refreshRenderer();
    });

    const iconInput = header.createEl("input", {
      type: "text",
      cls: "cmd-dock-cat-icon",
      attr: { placeholder: "Icône Lucide (ex: workflow)", "aria-label": "Icône Lucide" },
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
      attr: { placeholder: "#couleur", "aria-label": "Couleur (optionnel)" },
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

    const sideSelect = header.createEl("select", { cls: "cmd-dock-cat-side", attr: { "aria-label": "Côté du ruban" } });
    for (const side of ["left", "right"] as const) {
      const option = sideSelect.createEl("option", { value: side, text: side === "left" ? "Gauche" : "Droite" });
      if (category.side === side) option.selected = true;
    }
    sideSelect.addEventListener("change", () => {
      category.side = sideSelect.value === "right" ? "right" : "left";
      this.host.save();
      this.host.refreshRenderer();
    });

    const iconBtn = (label: string, iconName: string, onClick: () => void, cls = "") => {
      const b = header.createEl("button", { cls: `cmd-dock-icon-btn ${cls}`.trim(), attr: { "aria-label": label, title: label, type: "button" } });
      setIcon(b, iconName);
      b.addEventListener("click", (e) => {
        e.preventDefault();
        onClick();
      });
      return b;
    };

    iconBtn("Monter", "arrow-up", () => {
      this.host.moveCategory(category.id, -1);
      this.display();
    });
    iconBtn("Descendre", "arrow-down", () => {
      this.host.moveCategory(category.id, 1);
      this.display();
    });
    iconBtn("Supprimer la catégorie", "trash-2", () => {
      if (!window.confirm(`Supprimer la catégorie « ${category.name} » ?`)) return;
      this.host.deleteCategory(category.id);
      this.display();
    }, "mod-warning");

    // Actions list
    const actionsWrap = card.createDiv({ cls: "cmd-dock-actions" });
    if (category.actions.length === 0) {
      actionsWrap.createDiv({ cls: "cmd-dock-actions-empty", text: "Aucune action." });
    } else {
      category.actions.forEach((action, index) => {
        const row = actionsWrap.createDiv({ cls: "cmd-dock-action-row" });
        row.setAttribute("title", action.ref);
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
        const source = resolveActionSource(this.app, action.ref);
        const refShort = action.ref.replace(/^command:/, "").replace(/^ribbon:/, "ruban · ");
        metaWrap.createSpan({
          cls: "cmd-dock-action-ref",
          text: source ? `${source} · ${refShort}` : refShort,
        });
        const iconInput = row.createEl("input", {
          type: "text",
          cls: "cmd-dock-action-icon-input",
          attr: { placeholder: resolvedIcon || "terminal", title: "Icône personnalisée (nom Lucide, ex: calendar) — vide = icône d'origine", "aria-label": "Icône de l'action" },
        });
        iconInput.value = action.icon || "";
        iconInput.addEventListener("input", () => {
          action.icon = iconInput.value.trim() || undefined;
          const nextIcon = action.icon?.trim() || resolveActionIcon(this.app, action.ref);
          renderActionIcon(nextIcon);
          iconInput.placeholder = nextIcon || "terminal";
          this.host.save();
          this.host.refreshRenderer();
        });
        const rowBtns = row.createDiv({ cls: "cmd-dock-action-btns" });
        const mk = (name: string, iconName: string, fn: () => void, extra = "") => {
          const b = rowBtns.createEl("button", { cls: `cmd-dock-icon-btn ${extra}`.trim(), attr: { "aria-label": name, title: name, type: "button" } });
          setIcon(b, iconName);
          b.addEventListener("click", (e) => {
            e.preventDefault();
            fn();
          });
        };
        mk("Monter", "arrow-up", () => {
          this.host.moveAction(category.id, index, -1);
          this.display();
        });
        mk("Descendre", "arrow-down", () => {
          this.host.moveAction(category.id, index, 1);
          this.display();
        });
        mk("Retirer", "x", () => {
          this.host.removeAction(category.id, index);
          this.display();
        }, "mod-warning");
      });
    }

    const addActionBtn = card.createEl("button", { text: "＋ Ajouter une action", cls: "cmd-dock-add-action" });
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

  private renderImportExport(containerEl: HTMLElement): void {
    containerEl.createEl("h3", { text: "Import / export" });
    const toolbar = containerEl.createDiv({ cls: "cmd-dock-settings-toolbar" });

    const exportBtn = toolbar.createEl("button", { text: "Exporter la configuration" });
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
      new Notice("Configuration Command Dock exportée.");
    });

    const importBtn = toolbar.createEl("button", { text: "Importer une configuration" });
    importBtn.addEventListener("click", () => {
      const modal = new ImportConfigModal(this.app, (data) => {
        this.host.replaceData(data);
        this.host.refreshRenderer();
        this.display();
        new Notice("Configuration Command Dock importée.");
      });
      modal.open();
    });

    const resetBtn = toolbar.createEl("button", { text: "Tout effacer", cls: "mod-warning" });
    resetBtn.addEventListener("click", () => {
      if (!window.confirm("Supprimer toutes les catégories Command Dock ?")) return;
      this.host.replaceData(normalizeData({ schemaVersion: 1, categories: [], settings: this.host.data.settings }));
      this.host.refreshRenderer();
      this.display();
    });
  }
}
