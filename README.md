# Command Dock

Lightweight Obsidian plugin that groups any command or ribbon button into configurable sidebar categories.

## Features

- Create categories with name, Lucide icon, colour and ribbon side (left/right).
- Add actions by searching every command exposed by any plugin, or any ribbon button.
- Popup launcher with keyboard navigation (`Enter`/`Space`, `Esc`).
- Optionally hides original ribbon icons for actions assigned to a category (unresolved actions stay visible).
- Per-vault configuration stored in `data.json`; export/import JSON.
- Non-blocking: single debounced `MutationObserver`, `requestAnimationFrame` rendering, no polling, no vault scan.
- Zero runtime dependencies (TypeScript + esbuild).

## Install (development)

```bash
npm install
npm run build
```

Copy `manifest.json`, `main.js`, `styles.css` to `<vault>/.obsidian/plugins/command-dock/` and enable the plugin in Obsidian (desktop only).

## Data model

```json
{
  "schemaVersion": 1,
  "categories": [
    {
      "id": "cat_abc",
      "name": "Operon",
      "icon": "workflow",
      "color": "",
      "side": "left",
      "order": 0,
      "actions": [{ "ref": "command:operon:open-task-finder" }]
    }
  ],
  "settings": {
    "enabled": true,
    "hideAssignedIcons": true,
    "closeOnOutsideClick": true
  }
}
```

- `command:<command-id>` references a command from Obsidian's command registry.
- `ribbon:<aria-label>` references a ribbon button that has no matching command.

## Architecture

```
src/main.ts           plugin lifecycle + host API
src/types.ts          schema v1 + normalization
src/store.ts          debounced persistence
src/actions.ts        command/ribbon registry + execution
src/renderer.ts       sidebar buttons, popup, source hiding, observer
src/settings-tab.ts   settings UI, import/export
src/picker.ts         searchable action picker modal
src/scheduler.ts      debounce + requestAnimationFrame
```

## License

MIT
