import type { PluginLanguage } from "./i18n";

export type DockSide = "left" | "right";

export interface ActionRef {
  /** Stable reference: command:<command-id> or ribbon:<aria-label> */
  ref: string;
  /** Optional stable alias used when the original id changes */
  alias?: string;
  /** Optional custom Lucide icon name overriding the default icon */
  icon?: string;
}

export interface Category {
  id: string;
  name: string;
  /** Lucide icon name, e.g. "workflow". Empty falls back to "layers". */
  icon: string;
  /** Optional CSS colour for the button icon. */
  color: string;
  side: DockSide;
  order: number;
  actions: ActionRef[];
}

export interface DockSettings {
  enabled: boolean;
  hideAssignedIcons: boolean;
  closeOnOutsideClick: boolean;
  openOnHover: boolean;
  language: PluginLanguage;
  /** Ordered labels (ribbon refs) of ungrouped ribbon items. */
  looseOrder: string[];
  /** Labels of standalone ribbon items disabled in Command Dock. */
  looseDisabled: string[];
}

export interface DockData {
  schemaVersion: number;
  categories: Category[];
  settings: DockSettings;
}

export const SCHEMA_VERSION = 1;

export const DEFAULT_SETTINGS: DockSettings = {
  enabled: true,
  hideAssignedIcons: true,
  closeOnOutsideClick: true,
  openOnHover: false,
  language: "auto",
  looseOrder: [],
  looseDisabled: [],
};

export function normalizeData(raw: unknown): DockData {
  const input = (raw && typeof raw === "object" ? raw : {}) as Partial<DockData>;
  const settings: DockSettings = {
    enabled: typeof input.settings?.enabled === "boolean" ? input.settings.enabled : DEFAULT_SETTINGS.enabled,
    hideAssignedIcons:
      typeof input.settings?.hideAssignedIcons === "boolean"
        ? input.settings.hideAssignedIcons
        : DEFAULT_SETTINGS.hideAssignedIcons,
    closeOnOutsideClick:
      typeof input.settings?.closeOnOutsideClick === "boolean"
        ? input.settings.closeOnOutsideClick
        : DEFAULT_SETTINGS.closeOnOutsideClick,
    openOnHover:
      typeof input.settings?.openOnHover === "boolean"
        ? input.settings.openOnHover
        : DEFAULT_SETTINGS.openOnHover,
    language:
      input.settings?.language === "en" ||
      input.settings?.language === "fr" ||
      input.settings?.language === "de"
        ? input.settings.language
        : "auto",
    looseOrder: Array.isArray(input.settings?.looseOrder)
      ? input.settings.looseOrder.filter((x): x is string => typeof x === "string")
      : [],
    looseDisabled: Array.isArray(input.settings?.looseDisabled)
      ? input.settings.looseDisabled.filter((x): x is string => typeof x === "string")
      : [],
  };

  const categories: Category[] = Array.isArray(input.categories)
    ? input.categories
        .filter((c): c is Category => !!c && typeof c === "object")
        .map((c, index) => ({
          id: typeof c.id === "string" && c.id ? c.id : makeId(),
          name: typeof c.name === "string" && c.name.trim() ? c.name.trim() : "Catégorie",
          icon: typeof c.icon === "string" ? c.icon : "",
          color: typeof c.color === "string" ? c.color : "",
          side: c.side === "right" ? "right" : "left",
          order: typeof c.order === "number" && Number.isFinite(c.order) ? c.order : index,
          actions: Array.isArray(c.actions)
            ? c.actions
                .filter((a): a is ActionRef => !!a && typeof a === "object" && typeof (a as ActionRef).ref === "string")
                .map((a) => ({
                  ref: a.ref,
                  ...(typeof a.alias === "string" && a.alias ? { alias: a.alias } : {}),
                  ...(typeof a.icon === "string" && a.icon ? { icon: a.icon } : {}),
                }))
            : [],
        }))
    : [];

  // Ensure deterministic order values
  categories.sort((a, b) => a.order - b.order);
  categories.forEach((c, i) => {
    c.order = i;
  });

  return {
    schemaVersion: SCHEMA_VERSION,
    categories,
    settings,
  };
}

export function makeId(prefix = "cat"): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
