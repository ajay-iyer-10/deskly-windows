# TODO

Backlog of planned work that is not yet built: new widgets and individual features. Pick items by priority (High first), then top to bottom, unless told otherwise.

**Rules**
- One row per item: name, priority, status, and a short description of how it works.
- Priorities: `High`, `Medium`, `Low`.
- Statuses: `Planned` (not started), `In progress` (being built or tested).
- Once a PR for an item is raised, **remove its row from this file**. The PR and git history are the record.
- To plan something new, add a row at the bottom of its table with status `Planned` and a priority.
- New widgets go under **Widgets**; everything else (app UI, enhancements, tooling) goes under **Features**.

## Widgets

| # | Widget | Priority | Status | How it works |
|---|--------|----------|--------|--------------|
| 1 | Countdown | Medium | Planned | Offline timer to a user-chosen date and time, showing days/hours/minutes remaining with a label (e.g. "Trip to Goa"). Shows a "done" state when reached. Customize: target, label, units shown. |
| 2 | Currency / Crypto Ticker | Medium | Planned | Network widget showing prices for user-chosen currency pairs or coins, with 24h change and a small trend arrow. Same network pattern as Weather (cache, rate limit, back off). Customize: pairs/coins, base currency, refresh interval. |
| 3 | Dock | Low | Planned | macOS-style dock as an addition to the Windows taskbar, not a replacement: pinned apps, folders and links, hover magnification, running-app indicators and auto-hide. Needs new Rust commands (launch, running-app detection); scope it into a design first as it is bigger than a normal widget. |

## Features

| # | Feature | Priority | Status | What it involves |
|---|---------|----------|--------|------------------|
| 1 | Enhance the app UI | High | In progress | Visual and usability refresh of the manager window (`dist/index.html`): widget list, Customize panel and overall styling. Agree the scope and look before building. |
