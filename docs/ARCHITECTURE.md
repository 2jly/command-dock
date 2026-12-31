# Architecture

Command Dock is a desktop-only Obsidian plugin built with TypeScript and bundled with esbuild. It has **zero runtime dependencies** (only Obsidian APIs) and no internal patches.

## Modules

| Module | Responsibility |
| --- | --- |
| `src/main.ts` | `Plugin` lifecycle: loads data, creates renderer, registers settings tab, forwards `layout-change` to a cheap check, exposes host API (`createCategory`, `moveAction`, `moveActionTo`, `replaceData`…). |
| `src/types.ts` | Data schema (`schemaVersion: 1`), defaults, `normalizeData()` validation/migration, `makeId()`. |
| `src/store.ts` | Debounced `data.json` writes (400 ms), skips unchanged JSON, `flush()` for immediate writes. |
| `src/actions.ts` | Builds the action registry from `app.commands` and live ribbon buttons; resolves labels, icons (Lucide or raw SVG), sources; executes commands or clicks ribbon buttons. |
| `src/renderer.ts` | Injects category buttons into `.workspace-ribbon > .side-dock-actions`, assigns them to anchor slots in configured order, hides assigned source icons, manages popups, hover/click, drag & drop reorder, popup template cache and prebuild. |
| `src/settings-tab.ts` | Settings UI: general toggles, language selector, category editor (icon/colour/side/order), action list (icons, icon override input, ↑/↓/remove, drag & drop), import/export, About section. |
| `src/picker.ts` | Searchable modal listing all commands and ribbon actions; multi-add with duplicate prevention. |
| `src/scheduler.ts` | Coalesces work with debounce + `requestAnimationFrame`; cancels safely. |
| `src/i18n.ts` | EN/FR/DE dictionaries, `auto` language detection and translator factory with `{var}` interpolation. |

## Rendering flow

1. `onLayoutReady` starts the renderer; a `MutationObserver` watches only `.workspace-ribbon > .side-dock-actions` containers (not the whole document).
2. `apply()` computes a lightweight content signature (settings + categories + ribbon labels). If unchanged and buttons are connected, it does nothing.
3. When needed: popup closes, buttons are removed, assigned source ribbon icons are hidden, and category buttons are inserted before anchor slots in category order.
4. Popups are cloned from cached templates (pre-built 120 ms after apply) and positioned from a cached anchor rect with a fixed width, avoiding forced layout reflows.
5. `layout-change` events only check button connectivity before scheduling a rebuild.

## Performance principles

- No full-document `MutationObserver`; no polling; no vault scanning.
- `requestAnimationFrame` scheduling, 16 ms debounce, O(1) Map lookups.
- Resolved action labels/icons/sources cached per category; popup templates cached and prebuilt.
- Hover open is synchronous; popup animations are disabled for instant display.
- Drag & drop reorder updates data and invalidates only affected caches.

## Compatibility

- Desktop only (`isDesktopOnly: true`), Obsidian >= 1.5.0.
- CSS scoped under `.cmd-dock-*`, using Obsidian CSS variables (works with light/dark themes and Minimal).
- No hardcoded vault paths; configuration is stored per vault and portable via JSON export/import.
