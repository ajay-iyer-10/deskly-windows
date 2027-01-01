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
| 7 | Habit Tracker | Medium | Planned | Offline list of user-defined habits with a daily tick and a streak count. Habits and history are user content, so "Reset to defaults" keeps them. Customize: layout, days of history shown. |
| 8 | Stopwatch / Timer | Medium | Planned | Offline stopwatch with laps and quick countdown timers (unlike Countdown, which targets a date), with a Notch alert when a timer ends. Survives restarts like Pomodoro. Customize: layout, preset durations, chime. |
| 9 | Break / Water Reminder | Low | Planned | Offline reminder that nudges through the Notch at a chosen interval. Customize: message, interval, active hours. |
| 10 | Photo Frame | Low | Planned | Slideshow of images from a user-chosen folder. Needs Rust commands to pick and read the folder. Customize: folder, interval, fit, shuffle. |
| 11 | Quick Links | Low | Planned | One-click tiles for apps, folders and websites. Needs a Rust command to launch them; a first step towards the Dock. Customize: links, layout, icon size. |
| 12 | Disk & Network | Low | Planned | Free space per drive and current upload/download speed, sampled in Rust like the System widget (or added to System instead). Customize: drives, units, refresh interval. |

## Features

| # | Feature | Priority | Status | What it involves |
|---|---------|----------|--------|------------------|
| 6 | Test on other machines | High | In progress | Install on a clean PC or VM without dev tools; also cover Windows 10, 125–150% scaling, two monitors and a desktop with no battery. |
