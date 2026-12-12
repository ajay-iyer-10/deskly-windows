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
| 5 | Cricket Scores | Medium | In progress | Built: favourites-only fetching from ESPN's public feed, full and compact layouts, format filters, Notch alerts. **Still to test with a live match** (checklist items 12 to 14 in `.claude/skills/widget-testing/checklists/cricket.md`): the live highlight and score updates, wicket / innings break / result alerts in the Notch, and a match moving to a finished result when it ends. Also to watch: ESPN's feed is unofficial and can change. |
| 6 | Football Scores | Medium | In progress | Built and merged: favourites-only fetching from ESPN's public feed, full and compact layouts, Notch alerts. **Still to test with a live match** (checklist items 14 to 17 in `.claude/skills/widget-testing/checklists/football.md`): the live minute, half time and full time, goal / kick-off / full-time alerts in the Notch, and the teams' results refreshing when a match ends. Also to watch: ESPN's feed is unofficial and can change. |

## Features

| # | Feature | Priority | Status | What it involves |
|---|---------|----------|--------|------------------|
| 1 | App icon | High | Planned | `icon.ico` holds only a 16×16 image. Make a multi-size icon set for the app, tray and installer. Waiting for the logo from the project owner. |
| 3 | Installer details | High | Planned | Add publisher and description in `tauri.conf.json`, and build the release installer from the tagged commit. |
| 4 | Version in the app | High | Planned | Show the version number in the manager footer with a link to GitHub releases, so bug reports can name a version. |
| 5 | README for users | High | Planned | Add screenshots, a download link and install steps (including the Windows warning for unsigned apps, if shipping unsigned). |
| 6 | Test on other machines | High | Planned | Install on a clean PC or VM without dev tools; also cover Windows 10, 125–150% scaling, two monitors and a desktop with no battery. |
| 7 | Small-screen layout | Medium | Planned | Check that the manager window (720 tall) and the taller widgets fit on short screens. |
| 8 | Error log | Medium | Planned | The release build has no console, so errors vanish. Write them to a log file in the app config folder. |
| 9 | Notch without a battery | Medium | Planned | Desktop PCs show a full, charging battery until switched off. Hide it automatically if a missing battery can be detected. |
| 10 | Automated release build | Low | Planned | GitHub Actions workflow that builds the installer for a tagged release. |
