# Changelog

All notable changes to Command Dock will be documented in this file.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed

- Ribbon actions no longer display the generic "Ruban" source label under every item in category popups and settings rows.

## [0.1.0] - 2026-12-31

### Added

- Sidebar categories grouping Obsidian commands and ribbon buttons.
- Category settings: name, Lucide icon, colour, ribbon side (left/right), order.
- Searchable action picker with multi-add, per-action Lucide icon override, and order controls.
- Drag & drop reordering of actions in settings and directly inside category popups.
- Optional hover opening, optional hiding of assigned original ribbon icons.
- Action icons resolved from Lucide or original ribbon SVG; fallback `terminal`.
- Import / export JSON configuration, stored per vault.
- Multilingual interface: auto, English, French, German.
- Settings "About" section with GitHub, bug report, issues, README and MIT license links.
- Performance: debounced scoped MutationObservers, `requestAnimationFrame` rendering, prebuilt popup templates, cached action resolution.
- Unit tests (Vitest + jsdom), coverage, CI workflow and release workflow.
