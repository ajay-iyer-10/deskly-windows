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
| 1 | App icon | High | Planned | `icon.ico` holds only a 16×16 image. Make a multi-size icon set for the app, tray and installer. Waiting for the logo from the project owner. |
| 2 | Uninstall cleanup | High | Planned | Uninstalling leaves the "Start with Windows" registry entry behind. Remove it with an installer hook, then update the note in `HOW_TO_RUN.md`. |
| 3 | Installer details | High | Planned | Add publisher and description in `tauri.conf.json`, ship only the setup `.exe` (no MSI), and build the release installer from the tagged commit. |
| 4 | Version in the app | High | Planned | Show the version number in the manager footer with a link to GitHub releases, so bug reports can name a version. |
| 5 | README for users | High | Planned | Add screenshots, a download link and install steps (including the Windows warning for unsigned apps, if shipping unsigned). |
| 6 | Test on other machines | High | Planned | Install on a clean PC or VM without dev tools; also cover Windows 10, 125–150% scaling, two monitors and a desktop with no battery. |
| 7 | Small-screen layout | Medium | Planned | Check that the manager window (720 tall) and the taller widgets fit on short screens. |
| 8 | Error log | Medium | Planned | The release build has no console, so errors vanish. Write them to a log file in the app config folder. |
| 9 | Notch without a battery | Medium | Planned | Desktop PCs show a full, charging battery until switched off. Hide it automatically if a missing battery can be detected. |
| 10 | Automated release build | Low | Planned | GitHub Actions workflow that builds the installer for a tagged release. |
