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
| 4 | Stock Tracker | Low | Planned | Network widget showing user-chosen stocks and indices with price, day change and a small trend line. Parked until a suitable data source is found: Yahoo Finance's terms forbid automated access, and no free official API checked clearly allows it with Indian coverage. Same network pattern as Weather (cache, rate limit, back off). Customize: symbols, layout, refresh interval. |
| 5 | Cricket Scores | Medium | Planned | Network widget showing live, recent and upcoming matches for user-chosen teams or series. Pick a data source before building (may need an API key and have a daily request limit). Same network pattern as Weather. Customize: teams/series, match format, refresh interval. |
| 6 | Football Scores | Medium | Planned | Network widget showing live scores, results and fixtures for user-chosen leagues and teams, with kick-off times in local time. Pick a data source before building (may need an API key). Same network pattern as Weather. Customize: leagues, favourite team, refresh interval. |

## Features

| # | Feature | Priority | Status | What it involves |
|---|---------|----------|--------|------------------|
| 1 | Enhance the app UI | High | In progress | Visual and usability refresh of the manager window (`dist/index.html`): widget list, Customize panel and overall styling. Agree the scope and look before building. |
