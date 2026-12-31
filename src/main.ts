import { Plugin } from "obsidian";
import { Category, DockData, makeId, normalizeData } from "./types";
import { DockStore } from "./store";
import { DockRenderer } from "./renderer";
import { CommandDockSettingTab } from "./settings-tab";
import { getTranslator } from "./i18n";

export default class CommandDockPlugin extends Plugin {
  data!: DockData;
  private store!: DockStore;
  private renderer!: DockRenderer;

  async onload(): Promise<void> {
    this.store = new DockStore(this);
    this.data = await this.store.load();

    this.renderer = new DockRenderer({
      app: this.app,
      getData: () => this.data,
      save: () => this.save(),
      moveActionTo: (categoryId, from, to) => this.moveActionTo(categoryId, from, to),
      moveCategoryTo: (fromId, toId, after) => this.moveCategoryTo(fromId, toId, after),
    });

    this.addSettingTab(new CommandDockSettingTab(this.app, this as any));

    this.app.workspace.onLayoutReady(() => {
      this.renderer.start();
    });

    this.registerEvent(
      this.app.workspace.on("layout-change", () => {
        this.renderer.refreshOnLayoutChange();
      })
    );
  }

  onunload(): void {
    this.renderer?.stop();
  }

  save(): void {
    this.store.save(this.data);
  }

  refreshRenderer(): void {
    this.renderer?.refresh();
  }

  // ----- host API used by the settings tab / picker -----

  createCategory(): Category {
    const maxOrder = this.data.categories.reduce((max, c) => Math.max(max, c.order), -1);
    const t = getTranslator(this.data.settings.language);
    const category: Category = {
      id: makeId(),
      name: t("newCategory").replace(/^[＋+\s]+/, "") || "Category",
      icon: "layers",
      color: "",
      side: "left",
      order: maxOrder + 1,
      actions: [],
    };
    this.data.categories.push(category);
    this.save();
    this.refreshRenderer();
    return category;
  }

  deleteCategory(id: string): void {
    this.data.categories = this.data.categories.filter((c) => c.id !== id);
    this.reindexCategories();
    this.save();
    this.refreshRenderer();
  }

  moveCategoryTo(fromId: string, toId: string, after: boolean): void {
    if (fromId === toId) return;
    const sorted = [...this.data.categories].sort((a, b) => a.order - b.order);
    const fromIndex = sorted.findIndex((c) => c.id === fromId);
    if (fromIndex < 0) return;
    const [moved] = sorted.splice(fromIndex, 1);
    let targetIndex = sorted.findIndex((c) => c.id === toId);
    if (targetIndex < 0) return;
    if (after) targetIndex += 1;
    sorted.splice(targetIndex, 0, moved);
    sorted.forEach((c, i) => (c.order = i));
    this.save();
    this.refreshRenderer();
  }

  moveCategory(id: string, direction: -1 | 1): void {
    const sorted = [...this.data.categories].sort((a, b) => a.order - b.order);
    const index = sorted.findIndex((c) => c.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= sorted.length) return;
    const tmp = sorted[index].order;
    sorted[index].order = sorted[target].order;
    sorted[target].order = tmp;
    sorted.sort((a, b) => a.order - b.order);
    sorted.forEach((c, i) => (c.order = i));
    this.save();
    this.refreshRenderer();
  }

  addAction(categoryId: string, ref: string): boolean {
    const category = this.data.categories.find((c) => c.id === categoryId);
    if (!category) return false;
    if (category.actions.some((a) => a.ref === ref)) return false;
    category.actions.push({ ref });
    this.save();
    this.refreshRenderer();
    return true;
  }

  removeAction(categoryId: string, index: number): void {
    const category = this.data.categories.find((c) => c.id === categoryId);
    if (!category || index < 0 || index >= category.actions.length) return;
    category.actions.splice(index, 1);
    this.save();
    this.refreshRenderer();
  }

  moveActionTo(categoryId: string, from: number, to: number): void {
    const category = this.data.categories.find((c) => c.id === categoryId);
    if (!category) return;
    if (from < 0 || from >= category.actions.length || to < 0 || to >= category.actions.length) return;
    if (from === to) return;
    const [moved] = category.actions.splice(from, 1);
    category.actions.splice(to, 0, moved);
    this.save();
    this.refreshRenderer();
  }

  moveAction(categoryId: string, index: number, direction: -1 | 1): void {
    const category = this.data.categories.find((c) => c.id === categoryId);
    if (!category) return;
    const target = index + direction;
    if (index < 0 || index >= category.actions.length || target < 0 || target >= category.actions.length) return;
    const tmp = category.actions[index];
    category.actions[index] = category.actions[target];
    category.actions[target] = tmp;
    this.save();
    this.refreshRenderer();
  }

  replaceData(data: DockData): void {
    this.data = normalizeData(data);
    this.save();
    this.refreshRenderer();
  }

  private reindexCategories(): void {
    this.data.categories.sort((a, b) => a.order - b.order);
    this.data.categories.forEach((c, i) => (c.order = i));
  }
}
