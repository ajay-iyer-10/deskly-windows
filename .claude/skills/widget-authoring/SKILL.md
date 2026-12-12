---
name: widget-authoring
description: How to build a new Deskly widget or enhance an existing one — the files to touch, the settings/merge contract, design rules and coding standards. Use before creating a widget, adding a setting or layout, or changing a widget's look or behavior.
---

# Building a Deskly widget

Read [design.md](design.md) and [coding-standards.md](coding-standards.md) before writing code. Starter files are in [template/](template/): `example-shared.js` and `example.html`, plus [wiring.md](template/wiring.md) with snippets for `main.rs`, the registry, `index.html` and the test file. Copy them, replace `example`/`Example`, and delete what you don't need.

## The four places a new widget touches

| # | File | What to add |
|---|---|---|
| 1 | `src-tauri/src/main.rs` → `WIDGETS` | `id`, `title` ("Deskly X"), `url` (`widgets/<id>.html`), starting `size`, first-launch `position` that doesn't overlap the others |
| 2 | `dist/shared/<id>-shared.js` | `DEFAULTS`, `merge()`, `LAYOUT_WIDTH_REM`, and **all** pure logic (no DOM, no timers, no `fetch`) |
| 3 | `dist/widgets/<id>.html` | The page: render from merged settings, call `WC.bootstrap(...)` last |
| 4 | `dist/shared/widget-registry.js` + `dist/index.html` | Registry entry (name, description, `merge`, `schema`, `preserve`), add it to `root.WidgetRegistry`, and add a `<script>` tag for `<id>-shared.js` in `index.html` **before** `widget-registry.js`, plus a `<template id="p-<id>">` preview there, a `META` entry in `manager-shared.js` and an icon in `manager/core.js` |

Then add `tests/<id>.test.js` and `.claude/skills/widget-testing/checklists/<id>.md` (see the `widget-testing` skill). The consistency test (`tests/contract.test.js`) fails until all four places agree.

## The settings contract (most bugs come from breaking this)

- Settings are **free-form JSON owned by the frontend**. Rust stores them and never reads them, so adding a setting never needs a Rust change.
- `merge(saved)` must accept *anything* (`undefined`, `null`, a string, old versions of the settings) and return a complete, valid object: `Object.assign(C.clone(DEFAULTS), saved)`, then `C.normalizeAppearance(S)`, then clamp/whitelist every widget field. It must be idempotent (`merge(merge(x))` equals `merge(x)`).
- Every value the Customize panel can produce must survive `merge()` unchanged: seg/select options, toggle true/false, range min and max. The contract test checks this.
- `patch_widget_settings` merges **top-level keys only**. To change one city or one event, send the whole array: `boot.patch({ cities: newArray })`.
- Things the user *creates* (events, notes, to-dos) go in the registry's `preserve: [...]` so "Reset to defaults" keeps them.
- State that isn't a setting but must survive restarts (a running timer, a cached forecast) is stored as a settings key (`runtime`, `cache`). Provide `settingsKey(S)` that leaves it out, and only rebuild the DOM when that key changes. Otherwise every save causes a re-render loop.
- `onSettings(partial, isInitial, isReset)` receives the **raw** saved object. Always do `S = XS.merge(partial)` first.

## Picking the right pattern

- **Offline, pure UI** (clock, pomodoro, calendar): the template as is.
- **Needs data only Rust can get** (System): add an `async` `#[tauri::command]` in `main.rs` (sync commands deadlock window creation on Windows), register it in `generate_handler!`, keep the logic in its own module with no Tauri types so it can be unit-tested, and poll it from the page only while the widget is open.
- **Needs the network** (Weather): `fetch()` from the page with an `AbortController` timeout. Cache the last good response with `boot.patch({ cache })`, show it with an "Offline · X ago" badge when a fetch fails, set a minimum refresh interval in `merge()`, rate-limit the manual refresh, and back off after failures (1, 2, 5, then 10 min). Parse responses in `<id>-shared.js` into a small model so it can be tested with fixtures. Credit the data source in the README.
- **The widget has a form or unsaved input** (Calendar): pass `allowClose: () => !formOpen` to `bootstrap` so right-clicking doesn't throw the input away.

## New settings field types

The manager builds the Customize panel from `schema`. Existing types: `seg`, `toggle`, `select`, `range`, `text`, `color` (`allowAuto`), `colorpair`, `cities`, `place`, `events-admin`. A new type means a new `case` in `dist/manager/settings.js`'s field renderer and a line in the comment at the top of `widget-registry.js`. Prefer the existing types.

## Done checklist

- [ ] All four places updated; `npm test` passes (the contract test covers the wiring)
- [ ] `tests/<id>.test.js` covers `merge()` with garbage and every piece of pure logic
- [ ] Renders correctly in every layout × Light/Dark/Auto/Custom × 50%/100%/200% scale, with no clipped text
- [ ] Works offline (or degrades gracefully with a cached value)
- [ ] Manual checklist written and run (`widget-testing` skill)
- [ ] README "Available widgets" + feature bullets, HOW_TO_RUN "Customizing widgets" section and roadmap updated
