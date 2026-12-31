# Contributing to Command Dock

Thanks for taking the time to contribute!

## Development setup

```bash
git clone https://github.com/2jly/command-dock.git
cd command-dock
npm install
npm run dev      # watch build
npm run build    # typecheck + production build
npm test         # unit tests
npm run coverage # tests + coverage report (coverage/)
```

To test in Obsidian, copy `manifest.json`, `main.js` and `styles.css` into
`<vault>/.obsidian/plugins/command-dock/` and enable the plugin.

## Project layout

```
src/main.ts           plugin lifecycle + host API
src/types.ts          schema v1 + validation/normalization
src/store.ts          debounced persistence
src/actions.ts        command/ribbon registry + resolution
src/renderer.ts       sidebar buttons, popup, drag reorder, observers
src/settings-tab.ts   settings UI, import/export, about
src/picker.ts         searchable action picker
src/scheduler.ts      debounce + requestAnimationFrame
src/i18n.ts           EN / FR / DE translations
tests/                Vitest unit tests (jsdom)
```

## Guidelines

- Use the public Obsidian API only — no internal patches.
- Keep the plugin non-blocking: debounce DOM work, avoid polling and full-document observers.
- Every new action reference must resolve stably or fail gracefully (no hidden icon for unresolved actions).
- Add translations for EN, FR and DE for any new UI string.
- Update `CHANGELOG.md` and README for user-facing changes.
- Run `npm run build` and `npm run coverage` before opening a PR.

## Pull requests

1. Fork and create a branch (`feat/...`, `fix/...`).
2. Keep commits focused and descriptive.
3. Add or update tests for your change.
4. Open a PR using the template and describe the manual checks done in Obsidian.

## Security

Please report security issues privately via GitHub Security Advisories on the repository rather than public issues.
