# Command Dock

[![CI](https://github.com/2jly/command-dock/actions/workflows/ci.yml/badge.svg)](https://github.com/2jly/command-dock/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
![Platform: desktop](https://img.shields.io/badge/platform-desktop-blue)

Lightweight **Obsidian** plugin (desktop) that groups any command or ribbon button into configurable sidebar categories. Formerly inspired by the idea of Sidebar Organizer, it is a clean-room implementation with its own architecture, data model and UI.

## Features

- **Categories in the ribbon** — one button per category on the left or right sidebar ribbon, with Lucide icon, optional colour and ordering.
- **Any action** — add any command exposed by any plugin, or any existing ribbon button (matched by its label).
- **Fast popups** — hover or click opens the category popup instantly; popups are pre-built and cached, labels wrap on long names.
- **Icons** — each item shows its real icon (Lucide or original ribbon SVG). You can override the icon of any item per action.
- **Reorder directly** — drag & drop actions inside a category popup, or in Settings (drag handle + ↑/↓ buttons).
- **Order control** — categories reorder in the ribbon according to the configured order (icons swap their slots instead of snapping back).
- **Optional hiding** — assigned original ribbon icons can be hidden; unresolved actions always stay visible.
- **Per-vault config** — stored in `.obsidian/plugins/command-dock/data.json`, exportable / importable as JSON.
- **Multilingual** — Auto (follows Obsidian), English, Français, Deutsch.
- **Performance first** — no runtime dependencies, scoped observers, `requestAnimationFrame` scheduling, cached icon/label resolution, no vault scanning, no polling.

## Installation

### Manual (recommended until a community release)

1. Download or build `main.js`, `manifest.json` and `styles.css`.
2. Copy them into `<your-vault>/.obsidian/plugins/command-dock/`.
3. Enable **Command Dock** in Obsidian → Settings → Community plugins.

### Build from source

```bash
git clone https://github.com/2jly/command-dock.git
cd command-dock
npm install
npm run build
```

Then copy `main.js`, `manifest.json`, `styles.css` into your vault plugin folder.

## Usage

1. Open **Settings → Command Dock**.
2. Click **＋ New category**, name it, set an icon (Lucide name, e.g. `workflow`), optional colour and side.
3. Click **＋ Add an action** and search commands or ribbon buttons; click to add.
4. Optionally set a custom icon per action (Lucide name, empty = original icon).
5. Reorder actions by dragging them (in Settings or directly in the category popup) or with ↑/↓ in Settings.
6. Hover (if enabled) or click the category button in the ribbon to open its popup.

### Useful settings

| Setting | Description |
| --- | --- |
| Enable Command Dock | Turns the category buttons on/off without uninstalling the plugin. |
| Language | Auto / English / Français / Deutsch. |
| Hide assigned original icons | Hides original ribbon buttons that match an action of a category. |
| Open categories on hover | Hover opens the popup; otherwise click opens it. |

### Action references

Actions are stored with stable references:

- `command:<command-id>` — a command from Obsidian's command registry (e.g. `command:operon:open-task-finder`).
- `ribbon:<aria-label>` — a ribbon button not necessarily backed by a command (e.g. `ribbon:Open calendar view`).

Each action may carry an optional `icon` (Lucide icon name) and `alias`.

## Data model

```json
{
  "schemaVersion": 1,
  "categories": [
    {
      "id": "cat_xyz",
      "name": "Operon",
      "icon": "workflow",
      "color": "",
      "side": "left",
      "order": 0,
      "actions": [
        { "ref": "ribbon:Open Pinned Tasks" },
        { "ref": "ribbon:Operon Calendar", "icon": "calendar" }
      ]
    }
  ],
  "settings": {
    "enabled": true,
    "hideAssignedIcons": true,
    "closeOnOutsideClick": true,
    "openOnHover": true,
    "language": "auto"
  }
}
```

## Development

```bash
npm install
npm run dev        # esbuild watch
npm run build      # tsc --noEmit + esbuild production
npm run typecheck
npm test           # Vitest (jsdom)
npm run coverage   # coverage report in coverage/
```

Tests cover normalization, i18n (EN/FR/DE), action registry and resolution, execution, debounced store and scheduler. Coverage report is generated with `@vitest/coverage-v8`.

## Architecture

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the module map and performance notes. In short:

```
src/main.ts           plugin lifecycle + host API
src/types.ts          schema v1 + validation/normalization
src/store.ts          debounced persistence
src/actions.ts        command/ribbon registry + execution + icons
src/renderer.ts       ribbon buttons, popup, drag reorder, observers
src/settings-tab.ts   settings UI, import/export, about
src/picker.ts         searchable action picker modal
src/scheduler.ts      debounce + requestAnimationFrame
src/i18n.ts           EN / FR / DE translations
```

## Contributing

Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md) and [CHANGELOG.md](CHANGELOG.md).
Use GitHub issues for bug reports and feature requests.

## License

[MIT](LICENSE) © 2026 2jly
