# Widget TODO

Backlog of widgets that are planned but not yet built. Pick them by priority (High first), then top to bottom, unless told otherwise.

**Rules**
- One row per widget: name, priority, status, and a short description of how it works.
- Priorities: `High`, `Medium`, `Low`.
- Statuses: `Planned` (not started), `In progress` (being built or tested).
- Once a PR for a widget is raised, **remove its row from this file**. The PR and git history are the record.
- To plan a new widget, add a row at the bottom with status `Planned` and a priority.

| # | Widget | Priority | Status | How it works |
|---|--------|----------|--------|--------------|
| 1 | Sticky Notes | Medium | In progress | Offline widget with free-text notes on a coloured card. Text autosaves into the widget's settings (list its key in `preserve` so "Reset to defaults" keeps it). Customize: note colour, font, size. |
| 2 | To-Do | Medium | Planned | Offline checklist: add, tick off, reorder and delete tasks, with a done/total counter. Tasks live in settings (listed in `preserve`). Customize: hide or auto-clear completed tasks, compact layout. |
| 3 | Countdown | Medium | Planned | Offline timer to a user-chosen date and time, showing days/hours/minutes remaining with a label (e.g. "Trip to Goa"). Shows a "done" state when reached. Customize: target, label, units shown. |
| 4 | F1 Next Race | Medium | Planned | Network widget showing the next Formula 1 race: circuit, country, local session times and a live countdown. Follows the Weather pattern (cache last good response in settings, rate-limit refreshes, back off on failure, works offline from cache). |
| 5 | Currency / Crypto Ticker | Medium | Planned | Network widget showing prices for user-chosen currency pairs or coins, with 24h change and a small trend arrow. Same network pattern as Weather (cache, rate limit, back off). Customize: pairs/coins, base currency, refresh interval. |
| 6 | Dock | Low | Planned | macOS-style dock as an addition to the Windows taskbar, not a replacement: pinned apps, folders and links, hover magnification, running-app indicators and auto-hide. Needs new Rust commands (launch, running-app detection); scope it into a design first as it is bigger than a normal widget. |
