---
name: widget-testing
description: Test a Deskly widget — run the automated suites, write new test cases for a widget's logic, and walk its manual checklist in the running app. Use after building or changing a widget, before committing, or when asked to test/verify a widget (e.g. "test the weather widget").
---

# Testing Deskly widgets

## Test layers

| Layer | Where | Run | Catches |
|---|---|---|---|
| Unit (per widget) | `tests/<id>.test.js` | `node --test tests/<id>.test.js` | Logic bugs in `<id>-shared.js`: merge/defaults, state machines, parsing, date math, formatting |
| Shared | `tests/common.test.js` | `node --test tests/common.test.js` | Appearance normalization, themes, colors, big-number sizing |
| Consistency | `tests/contract.test.js` | `node --test tests/contract.test.js` | Half-wired widgets: Rust `WIDGETS` vs registry vs page vs `index.html`, schema keys missing from defaults, Customize values that `merge()` throws away, bad `preserve` keys |
| Rust | `src-tauri/src/*.rs` `#[cfg(test)]` | `npm run test:rust` (one test: `cd src-tauri && cargo test <name>`) | State file load/save/migrate/corruption, settings merge/reset, temperature parsing, widget pages exist |
| Manual | [checklists/](checklists/) | `npm run dev` | Real windows: drag, pin, tray, restart restore, sizing, sound, sensors, network |

`npm test` runs every Node suite; `npm run test:all` adds Rust.

**Hooks already run the fast layers for you:**
- The Claude Code `PostToolUse` hook (`.claude/hooks/run-widget-tests.js`) runs the affected tests after every edit: `<id>-shared.js` or `<id>.html` → `tests/<id>.test.js` + contract; `common.js` / `widget-registry.js` / `widget.css` / `index.html` → all Node tests; `.rs` / `Cargo.toml` → `cargo test`. A failure is reported back as a blocking error — fix it before moving on.
- The git pre-commit hook (`.githooks/pre-commit`, enabled with `npm run hooks:install`) runs the same mapping on staged files.

## Procedure: "test the <id> widget"

1. `npm run test:all`. Everything must pass. If something fails, fix the code (or the test, if the test is wrong and you can explain why) and rerun.
2. Check coverage of what changed: every exported function of `<id>-shared.js` that changed should have a test. Add missing cases (see below).
3. Walk [checklists/common.md](checklists/common.md) and then `checklists/<id>.md` in the running app (`npm run dev`). You cannot see or click the app yourself: give the user the checklist items that are relevant to the change and ask them to report what they see, or ask them to run the full list before a release.
4. Report: which suites ran and their pass counts, tests you added, and checklist items that passed / failed / weren't checked. Never report a checklist item as passed unless someone actually checked it.

## Writing test cases for a widget

Use `node:test` + `node:assert/strict`, load modules with `tests/helpers.js` (`load("common.js")` first, then `load("<id>-shared.js")`). Pin time: pass `now` explicitly, using `at(y, m, d, h, mi)` from the helpers for local time or `Date.UTC(...)` for UTC. Never depend on the real clock, the machine's time zone (except through `at`), or the network.

Cover, for every widget:
- **`merge()`**: garbage input (`null`, strings, wrong types), out-of-range numbers clamp to the documented limits, unknown enum values fall back, user content is sanitized (truncated, capped, de-duplicated). The contract test already checks schema round-trips and idempotence.
- **Every pure function** with normal cases, boundaries (exactly at a threshold, first/last item, 0, empty) and bad input.
- **Time-based logic** across boundaries: midnight / new day, month ends (31st, Feb 28/29), DST weeks, 12 AM / 12 PM.
- **State machines** (Pomodoro): every transition, restore after a restart, and expiry while the app was closed.
- **Network widgets**: parse a trimmed real API response saved as a fixture in the test, error responses, missing fields, cache freshness, retry back-off, and that units/layout changes don't change the fetch key.
- **Rust-backed widgets**: test the pure parsing/selection module in Rust (like `temps.rs`); the page-side formatting in Node.

Name tests as the behavior in plain words ("a skipped focus session doesn't count"). One behavior per test; table-driven loops are fine for parsers.

When a bug is found manually, first write a failing test that reproduces it if the bug is in testable logic, then fix it.

## Writing a manual checklist for a new widget

Create `checklists/<id>.md` with the same shape as the existing ones: setup, then numbered checks grouped by Layouts, Settings, On-widget interaction, Persistence and Edge cases. Each item states the action and the expected result. Only include things the automated tests can't cover.
