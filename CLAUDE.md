# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Deskly: frameless desktop widgets for Windows, built on Tauri 2 (Rust backend + plain HTML/CSS/JS frontend). Requires Rust 1.90+, Node LTS, MSVC build tools, WebView2. User-facing docs live in `README.md` and `HOW_TO_RUN.md`; keep them in sync when behavior changes.

## Backlog

`TODO.md` holds two backlogs (name, priority, status, short description): **Widgets** (new widgets) and **Features** (individual pieces of work that are not a new widget, e.g. app UI improvements). When asked to build the next widget or feature, pick it from the matching table (highest priority first, then top to bottom, unless told otherwise) and set its status to `In progress`; for widgets, follow the `widget-authoring` skill. New ideas are added as a `Planned` row at the bottom of their table with a priority (`High`/`Medium`/`Low`). **Once a PR for an item is raised, remove its row from `TODO.md`.** The README roadmap stays as the user-facing overview, including enhancements to existing widgets not yet picked up in the Features table.

## Prototypes

Before any major UI enhancement, build a prototype in `prototypes/` as a simple standalone `.html` file (fake data, no Tauri calls, opens straight in a browser) and wait for the user's approval before implementing it in `dist/`. Name them `<area>-v<n>.html`; a revision the user should compare gets a new number. Prototypes are references only and are never loaded by the app.

## Commands

```
npm ci                               # install from the lockfile (see SECURITY.md)
npm run dev                          # tauri dev: builds Rust, opens the manager window
npm run build                        # installers in src-tauri/target/release/bundle/, deskly.exe in target/release/
npm test                             # all Node tests (tests/*.test.js, node:test, no dependencies)
node --test tests/weather.test.js    # one widget's tests
npm run test:rust                    # cargo test; one test: cd src-tauri && cargo test <name>
npm run test:all                     # both
npm run hooks:install                # once per clone: enables .githooks/ (pre-commit, pre-push, post-merge)
npm run security                     # security scan of every tracked file
```

Rust changes need `npm run dev` restarted. There is no JS bundler or linter. `tests/contract.test.js` checks that `WIDGETS`, the registry, the widget pages and `index.html` agree, and that every Customize value survives `merge()`.

A `PostToolUse` hook (`.claude/settings.json` → `.claude/hooks/run-widget-tests.js`) runs the tests affected by each edit; when it reports a failure, fix it before continuing. The pre-commit hook reuses the same script on staged files.

A security scan (`.claude/hooks/security-scan.js`) looks for leaked secrets, risky code patterns (`eval`, dynamic `innerHTML`, plain-HTTP URLs, `unsafe`/`Command::new`, Tauri "dangerous" options, sensitive files) and vulnerable dependencies (`npm audit`, plus `cargo audit` if installed). It scans only the lines a change adds, and runs at two points: **before a PR** (git `pre-push` + Claude `PreToolUse` on `gh pr create`; high-severity findings block) and **after a pull** (git `post-merge`/`post-rewrite` + Claude `PostToolUse` on `git pull`; report only). If a PR is blocked, fix the finding; mark a reviewed false positive with `security-scan:ignore` on that line. Manual runs: `npm run security` (whole repo), `node .claude/hooks/security-scan.js --pr|--pull [--strict]`.

**Dependencies follow `SECURITY.md`.** Before adding or changing any npm package or crate, read it. A `PreToolUse` hook (`.claude/hooks/dep-guard.js`) checks every `npm install`/`npx`/`cargo add`/`cargo install` against the registry and OSV (existence, lookalike names, 7-day cooldown, advisories, malware) and blocks the command if a check fails; do not work around a block, tell the user instead. Install npm packages with an exact version and `--before=<date 7+ days ago>`, pin crates with `cargo add name@=x.y.z`, install from lockfiles with `npm ci` / `--locked`, never use `npm update` or bare `cargo update`, and do not use pip, uv, yarn or pnpm. The pre-commit hook re-checks lockfile changes. Manual: `npm run deps:check`. Also per `SECURITY.md` ("Rules for the AI agent"): never delete anything outside this repository folder, and ask the user before installing anything else from the internet (installers, tools, scripts, extensions, other repos).

Project skills: `widget-authoring` (files to touch, settings contract, design rules, coding standards, template) and `widget-testing` (test layers, how to write cases, per-widget manual checklists). Use them when building, changing or testing a widget.

## Architecture

**`dist/` is source, not build output.** It is committed and served directly as Tauri's `frontendDist`. Edit files there. No build step and no npm imports in the frontend: scripts are loaded with `<script>` tags, each attaching a global (`WidgetCommon`, `ClockShared`, `WeatherShared`, ...) via an IIFE, and Tauri APIs come from `window.__TAURI__` (`withGlobalTauri: true`).

**Windows.** `main` is the manager (`dist/index.html`). Each widget is its own frameless, transparent, taskbar-less webview window whose label equals the widget id. Widget windows are created hidden; the page measures its frame and calls `resize_widget`, which sizes and shows the window (a 2s fallback shows it anyway). Closing the manager hides it to the tray; only tray → Quit exits.

**Adding a widget touches four places** (also documented in README):
1. `WIDGETS` in `src-tauri/src/main.rs`: id, title, url, initial size, first-launch position, `top_center` (`true` only for docked widgets like the notch).
2. `dist/shared/<id>-shared.js`: pure logic, including `merge`.
3. `dist/widgets/<id>.html`: loads `shared/widget.css` + `shared/common.js` + its own `<id>-shared.js` and calls `WidgetCommon.bootstrap({ id, frame, card, onSettings, allowClose? })`, which wires window sizing, drag, right-click-to-close and live settings.
4. `dist/shared/widget-registry.js` (name, description, `merge` function and settings schema) plus `dist/index.html` (`<script>` for `<id>-shared.js` before the registry, and a `<template id="p-<id>">` preview), plus the widget's entry in `META` (`dist/shared/manager-shared.js`) and its icon in `dist/manager/core.js`. The manager generates the whole Customize panel from the schema (field types listed at the top of the registry); the registry entry includes the shared Appearance section (`appearance`, or `appearanceWithout(...)` to drop unused controls). New field types require changes to `dist/manager/settings.js`.

**Manager themes.** `dist/manager/core.js` owns widget state, previews, Customize and the settings dialog; `dist/manager/themes/<id>.js` + `.css` only lay them out (the interface is described at the top of `core.js`). `desktop` is the default; the list is `THEMES` in `manager-shared.js`, the choice is kept in `localStorage`. Every theme's CSS is scoped under `.app.t-<id>`; avoid class names the Customize panel already uses (`info`, `sub`, `field`, `seg`, ...). A change to shared manager behavior has to be checked in all themes. The `desktop` theme uses `get_widget_layout` / `move_widget` and the `widget-layout` event (physical pixels).

**Widget themes.** `SKINS` in `common.js` holds each theme's palette and default font, `dist/shared/widget-themes.css` its shapes (keyed on `data-skin` on `<html>`; Classic has no rules). The theme for all widgets is `widget_theme` in `widgets_state.json` (`get_widget_theme` / `set_widget_theme`, `widget-theme` event); a widget's own choice is its `skin` setting (`"all"` = follow). The `theme` setting is only the color mode. Widget pages pass `onTheme: applyAppearance` to `bootstrap` so a change repaints them.

**Settings are free-form JSON owned by the frontend.** Rust never interprets them. Each `*-shared.js` exports `merge(saved)` that fills defaults and normalizes/clamps values (including `normalizeAppearance`); widgets should always render from merged settings. `patch_widget_settings` does a **shallow** (top-level key) merge, persists, and broadcasts a `widget-settings` event `{ id, settings, reset }` to every window; this is how the manager's live preview reaches widgets. Keys that hold user-created content (e.g. calendar events) must be listed in the registry entry's `preserve` so "Reset to defaults" keeps them.

**Persistence** (`main.rs`): a single `widgets_state.json` in the app config dir (`%APPDATA%\com.deskly.app`) holding per-widget `active`, `pinned`, `settings`, `position`. All read-modify-write goes through `STATE_LOCK` + `update_state`, writes are atomic (temp file + rename), and an unparseable file is copied to `widgets_state.corrupt.json` before being replaced. `AppState::migrate` upgrades the legacy v1 clock-only fields. Positions are saved 400ms after the last move (generation counter) and ignored on restore if off every monitor. A widget with no usable saved position is auto-placed (`placement.rs`): its `WIDGETS` position is fitted to the primary monitor's work area, re-fitted on each resize, and not saved until the user drags it. `widget-states` events keep the manager's buttons in sync.

**Commands must stay `async`.** On Windows, creating a window from a sync command deadlocks (sync commands run on the main thread). New commands must also be added to `generate_handler!` in `main()`.

**System widget data** comes from Rust: `get_system_stats` → `sampler.rs` (sysinfo for CPU/RAM; temps from LibreHardwareMonitor's local web server `http://localhost:<port>/data.json` via `ureq`, falling back to OS sensors). `temps.rs` holds the pure parsing/selection logic and its unit tests; `sampler.rs` deliberately has no Tauri types. The widget polls only while it is open.

**Network widgets** (Weather) `fetch()` directly from the page (CSP is null). Pattern to follow (`weather.html` + `weather-shared.js`): store the last good response in settings via `boot.patch({ cache })` so it survives restarts and works offline, ignore `cache` when deciding whether settings changed, rate-limit refreshes, and back off after failures.

**Pinning** toggles `always_on_bottom` vs `always_on_top`; always clear one before setting the other.
