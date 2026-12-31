export type PluginLanguage = "auto" | "en" | "fr" | "de";
export type Lang = "en" | "fr" | "de";

const en: Record<string, string> = {
  intro:
    "Group Obsidian commands and ribbon buttons into sidebar categories. Configuration is stored per vault and can be exported/imported.",
  enable: "Enable Command Dock",
  hideAssigned: "Hide assigned original icons",
  hideAssignedDesc:
    "Ribbon buttons recognised as an action of a category are hidden. Unresolved actions stay visible.",
  openOnHover: "Open categories on hover",
  openOnHoverDesc:
    "Hovering a category button opens its popup. Disabled: the popup opens on click.",
  language: "Language",
  languageDesc: "Language of the Command Dock interface (auto follows Obsidian).",
  langAuto: "Auto",
  langEn: "English",
  langFr: "Français",
  langDe: "Deutsch",
  looseItems: "Standalone items",
  looseItemsDesc:
    "Ribbon buttons not assigned to any category. Reorder them to change their order in the sidebar.",
  noLooseItems: "No standalone ribbon items.",
  looseEnable: "Enabled",
  categories: "Categories",
  newCategory: "＋ New category",
  noCategories:
    "No categories yet. Create one, then add actions (commands or ribbon buttons).",
  categoryFallback: "Category",
  categoryName: "Category name",
  categoryNameAria: "Category name",
  iconPlaceholder: "Lucide icon (e.g. workflow)",
  iconAria: "Lucide icon",
  colorPlaceholder: "#color",
  colorAria: "Color (optional)",
  sideAria: "Ribbon side",
  sideLeft: "Left",
  sideRight: "Right",
  moveUp: "Move up",
  moveDown: "Move down",
  deleteCategory: "Delete category",
  deleteCategoryConfirm: 'Delete category "{name}"?',
  noActions: "No actions.",
  removeAction: "Remove",
  dragReorder: "Drag to reorder",
  customIconPlaceholder: "terminal",
  customIconTitle:
    "Custom icon (Lucide name, e.g. calendar) — empty = original icon",
  actionIconAria: "Action icon",
  addAction: "＋ Add an action",
  importExport: "Import / export",
  exportConfig: "Export configuration",
  importConfig: "Import configuration",
  resetAll: "Clear all",
  resetConfirm: "Delete all Command Dock categories?",
  exportedNotice: "Command Dock configuration exported.",
  importedNotice: "Command Dock configuration imported.",
  importTitle: "Import a Command Dock configuration",
  importHelp: "Paste the exported JSON here, then click Import.",
  importButton: "Import",
  invalidJson: "Invalid JSON: {message}",
  about: "About",
  aboutText:
    "Command Dock v{version} — group commands and ribbon buttons into configurable sidebar categories. Open source, configured per vault.",
  linkGithub: "GitHub",
  linkBug: "Report a bug",
  linkIssues: "Issues / suggestions",
  linkReadme: "Documentation (README)",
  license: "MIT License",
  author: "Author: 2jly",
  popupEmpty: "No actions in this category.",
  actionOne: "1 action",
  actionMany: "{count} actions",
  pickerTitle: "Add an action — {name}",
  pickerSearch: "Search a command or ribbon button…",
  pickerSearchAria: "Search an action",
  pickerCount: "{count} action(s)",
  pickerSelected: "Already added",
  pickerAdd: "Add",
  pickerAdded: "Added",
  pickerMore: "… {count} more results — refine your search.",
  pickerNoResults: "No action found.",
  ribbon: "Ribbon",
};

const fr: Record<string, string> = {
  intro:
    "Regroupe des commandes Obsidian et des boutons du ruban dans des catégories affichées dans la sidebar. Configuration stockée par vault, exportable/importable.",
  enable: "Activer Command Dock",
  hideAssigned: "Masquer les icônes d'origine assignées",
  hideAssignedDesc:
    "Les boutons du ruban reconnus comme une action d'une catégorie sont masqués. Les actions non résolues restent visibles.",
  openOnHover: "Ouvrir les catégories au survol",
  openOnHoverDesc:
    "Passer la souris sur un bouton de catégorie ouvre le popup. Désactivé : le popup s'ouvre au clic.",
  language: "Langue",
  languageDesc: "Langue de l'interface de Command Dock (auto suit Obsidian).",
  langAuto: "Auto",
  langEn: "English",
  langFr: "Français",
  langDe: "Deutsch",
  looseItems: "Éléments seuls",
  looseItemsDesc:
    "Boutons du ruban non assignés à une catégorie. Réordonne-les pour changer leur ordre dans la sidebar.",
  noLooseItems: "Aucun élément seul dans le ruban.",
  looseEnable: "Actif",
  categories: "Catégories",
  newCategory: "＋ Nouvelle catégorie",
  noCategories:
    "Aucune catégorie. Crée une catégorie puis ajoute des actions (commandes ou boutons du ruban).",
  categoryFallback: "Catégorie",
  categoryName: "Nom de la catégorie",
  categoryNameAria: "Nom de la catégorie",
  iconPlaceholder: "Icône Lucide (ex: workflow)",
  iconAria: "Icône Lucide",
  colorPlaceholder: "#couleur",
  colorAria: "Couleur (optionnel)",
  sideAria: "Côté du ruban",
  sideLeft: "Gauche",
  sideRight: "Droite",
  moveUp: "Monter",
  moveDown: "Descendre",
  deleteCategory: "Supprimer la catégorie",
  deleteCategoryConfirm: "Supprimer la catégorie « {name} » ?",
  noActions: "Aucune action.",
  removeAction: "Retirer",
  dragReorder: "Glisser pour réordonner",
  customIconPlaceholder: "terminal",
  customIconTitle:
    "Icône personnalisée (nom Lucide, ex: calendar) — vide = icône d'origine",
  actionIconAria: "Icône de l'action",
  addAction: "＋ Ajouter une action",
  importExport: "Import / export",
  exportConfig: "Exporter la configuration",
  importConfig: "Importer une configuration",
  resetAll: "Tout effacer",
  resetConfirm: "Supprimer toutes les catégories Command Dock ?",
  exportedNotice: "Configuration Command Dock exportée.",
  importedNotice: "Configuration Command Dock importée.",
  importTitle: "Importer une configuration Command Dock",
  importHelp: "Colle ici le JSON exporté, puis clique sur Importer.",
  importButton: "Importer",
  invalidJson: "JSON invalide : {message}",
  about: "À propos",
  aboutText:
    "Command Dock v{version} — regroupe les commandes et boutons du ruban dans des catégories configurables de la sidebar. Projet open source, configuré par vault.",
  linkGithub: "GitHub",
  linkBug: "Signaler un bug",
  linkIssues: "Issues / suggestions",
  linkReadme: "Documentation (README)",
  license: "Licence MIT",
  author: "Auteur : 2jly",
  popupEmpty: "Aucune action dans cette catégorie.",
  actionOne: "1 action",
  actionMany: "{count} actions",
  pickerTitle: "Ajouter une action — {name}",
  pickerSearch: "Rechercher une commande ou un bouton du ruban…",
  pickerSearchAria: "Rechercher une action",
  pickerCount: "{count} action(s)",
  pickerSelected: "Déjà ajouté",
  pickerAdd: "Ajouter",
  pickerAdded: "Ajouté",
  pickerMore: "… {count} autres résultats — affine la recherche.",
  pickerNoResults: "Aucune action trouvée.",
  ribbon: "Ruban",
};

const de: Record<string, string> = {
  intro:
    "Gruppiert Obsidian-Befehle und Ribbon-Schaltflächen in Kategorien der Seitenleiste. Konfiguration pro Vault, exportier- und importierbar.",
  enable: "Command Dock aktivieren",
  hideAssigned: "Zugewiesene Original-Icons ausblenden",
  hideAssignedDesc:
    "Ribbon-Schaltflächen, die einer Kategorie-Aktion entsprechen, werden ausgeblendet. Nicht aufgelöste Aktionen bleiben sichtbar.",
  openOnHover: "Kategorien beim Hover öffnen",
  openOnHoverDesc:
    "Beim Überfahren einer Kategorie-Schaltfläche öffnet sich das Popup. Deaktiviert: Öffnen per Klick.",
  language: "Sprache",
  languageDesc: "Sprache der Command-Dock-Oberfläche (Auto folgt Obsidian).",
  langAuto: "Auto",
  langEn: "English",
  langFr: "Français",
  langDe: "Deutsch",
  looseItems: "Einzelne Elemente",
  looseItemsDesc:
    "Ribbon-Schaltflächen ohne Kategorie. Sortiere sie um, um ihre Reihenfolge in der Seitenleiste zu ändern.",
  noLooseItems: "Keine einzelnen Ribbon-Elemente.",
  looseEnable: "Aktiv",
  categories: "Kategorien",
  newCategory: "＋ Neue Kategorie",
  noCategories:
    "Noch keine Kategorien. Erstelle eine Kategorie und füge Aktionen hinzu (Befehle oder Ribbon-Schaltflächen).",
  categoryFallback: "Kategorie",
  categoryName: "Kategoriename",
  categoryNameAria: "Kategoriename",
  iconPlaceholder: "Lucide-Icon (z. B. workflow)",
  iconAria: "Lucide-Icon",
  colorPlaceholder: "#Farbe",
  colorAria: "Farbe (optional)",
  sideAria: "Ribbon-Seite",
  sideLeft: "Links",
  sideRight: "Rechts",
  moveUp: "Nach oben",
  moveDown: "Nach unten",
  deleteCategory: "Kategorie löschen",
  deleteCategoryConfirm: 'Kategorie „{name}" löschen?',
  noActions: "Keine Aktionen.",
  removeAction: "Entfernen",
  dragReorder: "Zum Umsortieren ziehen",
  customIconPlaceholder: "terminal",
  customIconTitle:
    "Benutzerdefiniertes Icon (Lucide-Name, z. B. calendar) — leer = Original-Icon",
  actionIconAria: "Aktions-Icon",
  addAction: "＋ Aktion hinzufügen",
  importExport: "Import / Export",
  exportConfig: "Konfiguration exportieren",
  importConfig: "Konfiguration importieren",
  resetAll: "Alles löschen",
  resetConfirm: "Alle Command-Dock-Kategorien löschen?",
  exportedNotice: "Command-Dock-Konfiguration exportiert.",
  importedNotice: "Command-Dock-Konfiguration importiert.",
  importTitle: "Command-Dock-Konfiguration importieren",
  importHelp: "Füge hier das exportierte JSON ein und klicke auf Importieren.",
  importButton: "Importieren",
  invalidJson: "Ungültiges JSON: {message}",
  about: "Über",
  aboutText:
    "Command Dock v{version} — gruppiert Befehle und Ribbon-Schaltflächen in konfigurierbare Kategorien der Seitenleiste. Open Source, pro Vault konfiguriert.",
  linkGithub: "GitHub",
  linkBug: "Fehler melden",
  linkIssues: "Issues / Vorschläge",
  linkReadme: "Dokumentation (README)",
  license: "MIT-Lizenz",
  author: "Autor: 2jly",
  popupEmpty: "Keine Aktionen in dieser Kategorie.",
  actionOne: "1 Aktion",
  actionMany: "{count} Aktionen",
  pickerTitle: "Aktion hinzufügen — {name}",
  pickerSearch: "Befehl oder Ribbon-Schaltfläche suchen…",
  pickerSearchAria: "Aktion suchen",
  pickerCount: "{count} Aktion(en)",
  pickerSelected: "Bereits hinzugefügt",
  pickerAdd: "Hinzufügen",
  pickerAdded: "Hinzugefügt",
  pickerMore: "… {count} weitere Ergebnisse — verfeinere die Suche.",
  pickerNoResults: "Keine Aktion gefunden.",
  ribbon: "Ribbon",
};

const TRANSLATIONS: Record<Lang, Record<string, string>> = { en, fr, de };

export function resolveLanguage(setting: PluginLanguage): Lang {
  if (setting === "en" || setting === "fr" || setting === "de") return setting;
  let raw = "";
  try {
    raw =
      window.localStorage.getItem("language") ||
      document.documentElement.lang ||
      navigator.language ||
      "en";
  } catch {
    raw = "en";
  }
  const lower = raw.toLowerCase();
  if (lower.startsWith("fr")) return "fr";
  if (lower.startsWith("de")) return "de";
  return "en";
}

export type Translator = (key: string, vars?: Record<string, string | number>) => string;

export function getTranslator(setting: PluginLanguage): Translator {
  const lang = resolveLanguage(setting);
  const dict = TRANSLATIONS[lang] || TRANSLATIONS.en;
  return (key, vars) => {
    let value = dict[key] ?? TRANSLATIONS.en[key] ?? key;
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        value = value.split(`{${k}}`).join(String(v));
      }
    }
    return value;
  };
}
