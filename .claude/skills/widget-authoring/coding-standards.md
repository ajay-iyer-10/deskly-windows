# Deskly coding standards

## Frontend (`dist/`)

`dist/` **is the source**, served as is. There is no bundler, no transpiler and no npm packages in the frontend.

### `<id>-shared.js`: pure logic

```js
/* <Widget> logic: what lives here. Pure functions (no DOM), tested in Node. */
(function (root) {
  "use strict";
  const C = root.WidgetCommon || (typeof require !== "undefined" ? require("./common.js") : null);
  // ... constants, DEFAULTS, merge, helpers ...
  root.ExampleShared = { LAYOUT_WIDTH_REM, DEFAULTS, merge, /* ... */ };
  if (typeof module !== "undefined") module.exports = root.ExampleShared;
})(typeof window !== "undefined" ? window : globalThis);
```

- The global is `<Pascal>Shared` (`ClockShared`, `WeatherShared`). Export everything the page or tests need.
- **No DOM, no `setTimeout`, no `fetch`, no `Date.now()` / `new Date()` inside logic.** Take `now` (epoch ms) as a parameter so tests can pin time (see `pomodoro-shared.js`, `weather-shared.js`). Only "make a fresh id" style helpers may read the clock.
- Return new objects instead of mutating inputs (Pomodoro's `start`/`pause` return a new runtime).
- Dates that are calendar days are `"YYYY-MM-DD"` strings and day math is done in UTC (`calendar-shared.js`), so daylight saving never shifts a date.
- Validate everything that comes from disk or the network: `C.num`, `C.clamp`, whitelist enums, truncate strings (`.slice(0, 120)`), cap array lengths.

### `<id>.html`: the page

- Load order: `../shared/widget.css`, `../shared/common.js`, `../shared/<id>-shared.js`, then one inline `<script>`.
- Short aliases at the top: `const WC = window.WidgetCommon, XS = window.ExampleShared;`
- Keep `let S = XS.merge({})` as the single source of truth. Render once with defaults so something shows immediately, then call `WC.bootstrap(...)` **last**.
- Split rendering into `applyAppearance()` (CSS variables), `buildStructure()` (innerHTML, only when settings change) and a cheap `tick()`/`render()` for live values. Don't rebuild the DOM every second.
- Call `boot.scheduleResize()` after anything that can change the content size.
- Any user or network text goes through `WC.escapeHtml` before `innerHTML`.
- Timers: align clock-like loops to the wall second (`setTimeout(loop, 1000 - Date.now() % 1000 + 5)`); clear and restart polling loops when their settings change (`pollKey`).
- Persist with `boot.patch({ key: value })`. Never call `invoke("patch_widget_settings")` directly from a widget.

### Style

- 2-space indent, double quotes, semicolons, `const` by default, arrow functions for one-liners.
- Comments explain *why* or a non-obvious rule ("the 31st falls back to the month's last day"), not what the next line does. Short section dividers: `// ---------- time ----------`.
- Keep the README, HOW_TO_RUN and these skills in sync with behavior changes.

## Rust (`src-tauri/`)

- Commands are `async fn` returning `Result<T, String>` (window creation from a sync command deadlocks on Windows). Validate the widget id with `def_for(&id)?`.
- Register new commands in `generate_handler![...]`.
- All state changes go through `update_widget` / `update_state` (they take `STATE_LOCK` and write atomically). Never write `widgets_state.json` yourself.
- Emit `widget-states` / `widget-settings` after changing what windows show, so the manager and widgets stay in sync.
- Put platform/data logic in its own module with no Tauri types (`sampler.rs`, `temps.rs`) and unit-test its pure parts with `#[cfg(test)] mod tests`.
- Errors that the user can't act on are logged with `eprintln!("[deskly] ...")`, never `unwrap()` in a command path.
- New dependencies: `default-features = false` and only the features you use; keep the binary small.
- Section dividers like the existing `// -----` blocks; doc comments on non-obvious structs and fields.

## Tests

- Every `<id>-shared.js` has a `tests/<id>.test.js` (`node:test` + `node:assert/strict`, load via `tests/helpers.js`).
- Use fixed times (`at(2026, 3, 10, 9, 0)` from the helpers, or `Date.UTC(...)`) and trimmed real API responses as fixtures.
- See the `widget-testing` skill for what to cover.
