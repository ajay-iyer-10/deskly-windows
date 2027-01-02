# <img src="dist/shared/logo.svg" alt="" width="40" height="40" align="top"> Deskly

**Free, open source desktop widgets for Windows.**

Deskly puts small, good-looking widgets right on your desktop and keeps them
out of your way. Add what you want, drag it where you like, pin it behind your
windows, and forget about it. It lives in your system tray and remembers your
setup between launches.

Built with [Tauri](https://tauri.app), so it stays lightweight instead of
shipping a full browser for every widget.

**[Download Deskly for Windows](https://github.com/ajay-iyer-10/deskly-windows/releases/latest)** · [Install steps](#install)

## Screenshots

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/clock.png" alt="Clock widget" width="280"><br><sub>Clock</sub></td>
    <td align="center"><img src="docs/screenshots/pomodoro.png" alt="Pomodoro widget" width="250"><br><sub>Pomodoro</sub></td>
    <td align="center"><img src="docs/screenshots/system.png" alt="System widget" width="260"><br><sub>System</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/weather.png" alt="Weather widget" width="270"><br><sub>Weather</sub></td>
    <td align="center"><img src="docs/screenshots/calendar.png" alt="Calendar widget" width="250"><br><sub>Calendar</sub></td>
    <td align="center"><img src="docs/screenshots/f1.png" alt="F1 Next Race widget" width="250"><br><sub>F1 Next Race</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/football.png" alt="Football Scores widget" width="270"><br><sub>Football Scores</sub></td>
    <td align="center"><img src="docs/screenshots/cricket.png" alt="Cricket Scores widget" width="270"><br><sub>Cricket Scores</sub></td>
    <td align="center"><img src="docs/screenshots/todo.png" alt="To-Do widget" width="240"><br><sub>To-Do</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/sticky-notes.png" alt="Sticky Notes widget" width="240"><br><sub>Sticky Notes</sub></td>
    <td align="center"><img src="docs/screenshots/notch.png" alt="Notch widget" width="270"><br><sub>Notch</sub></td>
  </tr>
</table>

### Widget themes

The same clock in all eight themes:

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/theme-classic.png" alt="Classic theme" width="200"><br><sub>Classic</sub></td>
    <td align="center"><img src="docs/screenshots/theme-desktop.png" alt="Glass theme" width="200"><br><sub>Glass</sub></td>
    <td align="center"><img src="docs/screenshots/theme-showroom.png" alt="Showroom theme" width="200"><br><sub>Showroom</sub></td>
    <td align="center"><img src="docs/screenshots/theme-deck.png" alt="Deck theme" width="200"><br><sub>Deck</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/theme-command.png" alt="Command theme" width="200"><br><sub>Command</sub></td>
    <td align="center"><img src="docs/screenshots/theme-cinema.png" alt="Cinema theme" width="200"><br><sub>Cinema</sub></td>
    <td align="center"><img src="docs/screenshots/theme-poster.png" alt="Poster theme" width="200"><br><sub>Poster</sub></td>
    <td align="center"><img src="docs/screenshots/theme-vice.png" alt="Neon Vice theme" width="200"><br><sub>Neon Vice</sub></td>
  </tr>
</table>

<sub>The widgets above are shown with sample data.</sub>

## Install

You need a 64-bit PC running Windows 10 or 11. Installing doesn't need an administrator password.

1. Open the [latest release](https://github.com/ajay-iyer-10/deskly-windows/releases/latest) and download
   the file ending in `-setup.exe`.
2. Run it. Windows will probably show **Windows protected your PC**, because the installer isn't
   code-signed (see below). Click **More info**, then **Run anyway**.
3. Follow the installer, then open Deskly from the Start menu.
4. Click a widget's icon in the bar at the bottom of the Deskly window to put it on your desktop. Drag it
   where you like; right-click it to close it.

**About the warning:** code-signing certificates cost money and Deskly is a free project, so Windows
can't tell who published it. Your browser may also say the file isn't commonly downloaded. Only download
Deskly from this repository's releases page. If you'd rather not run an unsigned file, you can read the
code and [build it yourself](#build-from-source).

**Good to know**

- Deskly uses Microsoft's WebView2, which most PCs already have. If yours doesn't, the installer
  downloads it, so you need to be online.
- Deskly starts with Windows, quietly in the system tray. Switch that off under the gear button.
- Closing the Deskly window leaves your widgets running. To exit, right-click the tray icon and choose **Quit**.
- **Updating:** download the newer installer and run it. Quit Deskly from the tray first.
- **Uninstalling:** use **Settings → Apps → Installed apps**. Tick the option to delete application data
  if you also want your settings, notes and events removed.
- **Something wrong?** [Open an issue](https://github.com/ajay-iyer-10/deskly-windows/issues) and attach
  `%APPDATA%\com.deskly.app\deskly.log` (paste that path into File Explorer's address bar).

## Features

- **Free and open source** — MIT licensed, no ads, no accounts, no analytics or tracking
- **Frameless widgets** with a clean, modern look
- **One window for everything** — preview, search, add and customize every widget, in light or dark to match Windows
- **Seven manager themes** — Desktop (the default: a miniature of your screen where you drag widgets into place), Showroom, Deck, Command, Cinema, Poster and Neon Vice. Switch under the gear button, which also shows the version and links to the releases page
- **Eight widget themes** — Classic (the default), Glass, Showroom, Deck, Command, Cinema, Poster and Neon Vice. Pick one for all widgets under the gear button, and give any widget its own in Customize
- **Pin to desktop** — keep any widget behind your other windows instead of on top
- **Highly customizable** — layouts, themes, fonts, colors, size, opacity and more, with live preview
- **Drag anywhere** — move widgets with the mouse, right-click to close
- **Tray-first** — close the manager window and your widgets keep running
- **Starts with Windows** — the installed app opens quietly in the tray when you sign in; switch it off in Deskly's settings (the gear button)
- **Error log** — problems are written to `%APPDATA%\com.deskly.app\deskly.log` on your PC, ready to attach to a bug report
- **Remembers your setup** — active widgets, settings, pin state and positions come back on next launch
- **Fits small screens** — a widget taller than your screen is drawn smaller than its Size setting until all of it fits
- **Reset position** — bring a lost widget back to the middle of the screen with the target button in the manager
- **Mostly offline** — fonts are bundled and every widget works without a network except Weather, F1 Next Race, Football Scores and Cricket Scores, which keep showing their last data when you're offline
- **Web-tech widgets** — each widget is plain HTML, CSS and JavaScript, so
  they are easy to build and restyle

## Available widgets

| Widget | Description |
|---|---|
| Clock | Big bold time with date, 12h/24h switch and a world cities row |
| Pomodoro | Focus timer with short and long breaks, session dots, progress bar and a chime |
| Stopwatch & Timer | Stopwatch with laps and a quick countdown timer with presets and a chime |
| Countdown | Time left until a date you choose, with your own label |
| System | Live CPU and RAM usage with history graphs, plus CPU/GPU temperatures |
| Weather | Current conditions, hourly strip and 5-day forecast for any city (Open-Meteo, no API key) |
| Calendar | Month view and agenda, with events you add on the widget (all-day or timed, colors, repeats) |
| Sticky Notes | Quick notes that save as you type, with up to 12 color-coded notes |
| To-Do | Checklist: add, tick off, reorder and delete tasks, with a done counter and progress bar |
| Habit Tracker | Daily habits with streaks and a green heatmap of your progress |
| F1 Next Race | The next Formula 1 race with a countdown and your local session times (Jolpica F1, no API key) |
| Football Scores | Results, live scores and the next fixtures for the teams and leagues you pick, with goal alerts in the Notch (ESPN's public feed, no key) |
| Cricket Scores | Results, live scores and the next fixtures for the teams and series you pick, with wicket and milestone alerts in the Notch (ESPN's public feed, no key) |
| Notch | A pill at the top of the screen (like the Mac notch): music with controls, battery, a volume pop-up and Deskly notifications |

**Clock**

- **Layouts:** Minimal, Standard, Dashboard (adds world cities with UTC offsets and day/night)
- **Time and date:** 12h/24h, seconds on/off, four date formats
- **World cities:** add, remove and reorder up to 4 cities, pick from any IANA time zone or type a city name

**Pomodoro**

- **Layouts:** Standard (mode switch, progress bar, session dots, today's count) or Compact
- **Timer:** focus 1–90 min, short break, long break, sessions before a long break
- **Behavior:** optional auto-start for breaks and focus sessions, generated chime when a session ends
- **Survives restarts:** a running timer keeps its place if you close and reopen Deskly

**Countdown**

- **Your date:** give it a label and pick a date and time in Customize; times are your PC's local time
- **Show:** whole days only, down to minutes, or down to seconds
- **Layouts:** Standard (with the target date) or Compact
- **When it ends:** the widget says "Time's up", and the Notch can announce it (needs the Notch on your desktop)
- **Offline**, and **"Reset to defaults" keeps your label and date**

**System**

- **Live stats:** CPU usage (with model and core count), RAM used/total/free, each with a history graph
- **Temperatures:** CPU and GPU, in °C or °F, turning amber and then red as they climb (you set the threshold)
- **Layouts:** Standard or Compact, refresh every 1–10 seconds
- **Idle-friendly:** it only samples while the widget is on your desktop
- **About temperatures:** Windows doesn't let normal apps read CPU/GPU temperatures. Deskly reads them from
  [LibreHardwareMonitor](https://github.com/LibreHardwareMonitor/LibreHardwareMonitor) when it's running
  (setup in [HOW_TO_RUN.md](HOW_TO_RUN.md)), and otherwise shows whatever sensor data Windows exposes

**Weather**

- **Layouts:** Compact, Standard (current conditions, humidity, wind, rain chance, UV, next 6 hours) or Full
  (adds a 5-day forecast with temperature range bars and sunrise/sunset)
- **Location:** search for any city by name. Pick one and you're done, no account or key
- **Units:** °C or °F, km/h or mph, 12h or 24h
- **Gentle on the free API:** refreshes every 30 minutes by default (you can slow it down, never faster than
  every 10), with a 15-second limit on the manual refresh button
- **Offline-friendly:** the last forecast is saved, shown instantly on launch, and kept on screen with an
  "Offline" badge if the connection drops. Retries back off automatically
- **Privacy:** Deskly sends only the coordinates of the place you picked to [Open-Meteo](https://open-meteo.com).
  No account, no API key, no location detection

**Calendar**

- **Add events right on the widget:** click a day, press **+ Add**, type a title, optionally a time
  (`9`, `930`, `2:30pm` all work), pick a color and a repeat. Click any event to edit or delete it
- **Repeats:** daily, weekly, monthly or yearly. A monthly event on the 31st lands on the last day of shorter
  months, and a Feb 29 birthday lands on Feb 28 in common years
- **Layouts:** Month (grid with colored event dots, the selected day's events underneath) or Agenda
  (what's coming up in the next 7 to 60 days, grouped by day)
- **Display:** week starts Monday or Sunday, optional ISO week numbers, 12h/24h times, light, dark or custom colors
- **Your events are safe:** they're stored locally, **"Reset to defaults" never deletes them**, saving is
  crash-safe, and an unreadable data file is backed up instead of overwritten
- Events are single-day (use a repeat for recurring ones). There are no reminders yet

**Sticky Notes**

- **Type and forget:** click the note and write. Text is saved a moment after you stop typing, and again when
  you click away, switch notes or close the widget
- **Up to 12 notes:** switch with the numbered tabs, add one with **+**, give each a color (it tints the whole
  widget). Deleting a note that has text asks you to click twice
- **Layouts:** Standard (tabs, colors, delete) or Compact (just the current note)
- **Display:** text size, how many lines show before the note scrolls, light, dark or custom colors
- **Your notes are safe:** they're stored locally, **"Reset to defaults" never deletes them**. Notes are plain
  text, up to 5,000 characters each

**Stopwatch & Timer**

- **Stopwatch:** hundredths, pause and resume, and up to 99 laps with the fastest in green and the slowest in red
- **Timer:** one countdown with preset buttons, −1 / +1 / +5 minutes, a progress bar, a chime and a Notch alert when it ends
- **Both at once:** they run independently, and a dot on the other tab shows it is still running. They keep going through
  a restart; a timer that ran out while the widget was closed just resets
- **Layouts:** Standard, or Compact (latest lap only, no progress bar or minute buttons)

**Habit Tracker**

- **Tick today:** up to 10 habits, each with its current streak. Only today can be ticked, so the history stays honest
- **Heatmap:** the darker the square (brighter on a dark card), the more of your habits you did that day.
  Click a habit's name to see only its history
- **Layouts:** Compact (last 7 days), Standard (16-week heatmap) or Full (26 weeks, plus adding, renaming and deleting habits)
- **Your history is safe:** it's stored locally and **"Reset to defaults" never deletes it**

**To-Do**

- **Your list, offline:** type a task and press Enter. Tick the circle to finish it, use the arrows to reorder,
  ✕ to delete. Up to 50 tasks of 140 characters, saved the moment you change them
- **Counter:** "2 of 5 done" with a progress bar, and **Clear done** to sweep ticked tasks away
- **Layouts:** Standard (progress bar, reorder arrows, Clear done) or Compact (just the list)
- **Completed tasks:** optionally hide them, or have Deskly remove them 1 hour, 1 day or 7 days after you tick them
- **Your tasks are safe:** they are stored locally and **"Reset to defaults" never deletes them**

**F1 Next Race**

- **Countdown:** days, hours and minutes to the next race, or to the next session of the weekend (practice, sprint, qualifying)
- **Your time zone:** every session time is shown in your PC's local time, with 12h or 24h format
- **Layouts:** Compact (race and countdown), Standard (adds the circuit and every session) or Full (adds the next three races)
- **Between seasons:** says the season is finished until next year's calendar is published, then switches over by itself
- **Offline-friendly:** the schedule is saved, so the countdown keeps running without a connection ("Offline · X ago" if a refresh fails).
  It checks at most every 1 to 24 hours (default 6), and ↻ refreshes at once
- **Privacy:** Deskly sends no personal data. It only asks [Jolpica](https://github.com/jolpica/jolpica-f1) for the public race calendar

**Football Scores**

- **Empty until you choose:** add your favourite teams (search by name, clubs and national teams) and leagues or tournaments (a built-in list) in Customize. Nothing is shown, and nothing is downloaded, before that
- **What it shows:** recent results in a scrollable list (live matches first, your teams before league matches) and the next three fixtures, with kick-off times in your local time
- **Fast and light:** it asks only for each favourite team's own results and fixtures (one request covers every competition the team plays in) and for the nearest matchdays of each favourite league, never a whole league or the whole day's matches. Changing favourites fetches only the new ones
- **Live scores:** while one of your matches is on, its league is checked every minute and the minute counts up in between
- **Layouts:** Full (crests, competition names) or Compact (short team names)
- **Notch alerts:** goals, kick-off and full time for your favourites pop up in the Notch (needs the Notch on your desktop)
- **Offline-friendly:** the last data is saved and shown with an "Offline" badge if a refresh fails
- **About the data:** it comes from ESPN's public JSON feed, which needs no account or key but is not an official, supported API. It can change or stop working without notice. Deskly sends only the team ids and league names you picked. Data from ESPN

**Cricket Scores**

- **Empty until you choose:** add your favourite teams (the main national and IPL teams are one click; search finds the rest) and series in Customize. Nothing is shown, and nothing is downloaded, before that
- **What it shows:** recent results in a scrollable list (live matches first, then your teams) with each side's score and where the match stands, and the next three fixtures in your local time
- **Formats:** switch Test and first-class, one-day and T20 matches on or off
- **Fast and light:** it asks only for your favourites, a month at a time. While one of your matches is on, its series is checked every 20 seconds (every 2 minutes during an innings break, lunch, tea or a rain delay)
- **Layouts:** Full (crests, series names, overs) or Compact (short team names)
- **Notch alerts:** wickets (who was out, how and to whom) and fifties and hundreds (team and batter); match starts, innings breaks and results can be switched on (needs the Notch on your desktop)
- **Offline-friendly:** the last data is saved and shown with an "Offline" badge if a refresh fails
- **About the data:** it comes from ESPN's public JSON feed, which needs no account or key but is not an official, supported API. It can change or stop working without notice. Deskly sends only the ids of the teams and series you picked, plus what you type in the team search. Data from ESPN

**Notch**

- **Docked at the top-center** of your main screen, always on top. It cannot be dragged, pinned behind windows or closed with a right-click; switch it off from the manager
- **Idle:** a small pill. When music plays it shows the cover and moving bars, plus your battery level
- **Hover to expand:** now-playing with previous / play-pause / next and a progress bar, battery with time remaining, and a volume slider (click the speaker to mute)
- **Pops up by itself** when the track changes, when the volume changes (Windows' own volume pop-up still appears too), and when another Deskly widget sends a notification (Pomodoro does when a session ends)
- **Music** comes from Windows' media controls, so it works with Spotify, browsers, VLC and anything else that shows up in the Windows media overlay
- **Battery:** hidden automatically on PCs without one
- **Not included yet:** Windows' own notifications (only Deskly's)
- **Customize:** compact or standard width, each module on or off, visualizer, low-battery level, how long pop-ups stay, and hiding when idle
- **Hides itself:** after 10 seconds idle it slides up, leaving a thin sliver at the top edge. Hover it to bring it back; pop-ups bring it out by themselves. Games in exclusive full screen still cover it

**Every widget** shares the same appearance controls: theme, color mode (Light / Dark /
Auto, which follows Windows, / Custom colors), accent color, font (the theme's own, 3 bundled
fonts, the system font or Sitka), size, opacity and corner radius. Clock, Pomodoro, Countdown, System and Weather also let you
choose the digit weight.

## Build from source

Full instructions are in **[HOW_TO_RUN.md](HOW_TO_RUN.md)**. The short version:

```
git clone https://github.com/ajay-iyer-10/deskly-windows.git
cd deskly-windows
npm ci
npm run dev
```

You'll need Rust, the Visual Studio C++ build tools, and Node.js installed.
HOW_TO_RUN.md walks through each.

## Development

```
npm test                # Node tests for widget logic and wiring
npm run test:rust       # Rust tests
npm run test:all        # both
npm run security        # scan for secrets, risky code and vulnerable dependencies
npm run hooks:install   # once per clone: enables the git hooks in .githooks/
```

Before adding or updating an npm package or crate, read [SECURITY.md](SECURITY.md).

## Project structure

```
deskly-windows/
├─ tests/                     # Node tests (node:test, no dependencies)
├─ prototypes/                # Standalone HTML mock-ups of UI changes, never loaded by the app
├─ dist/
│  ├─ index.html              # Deskly manager window: sample previews and script loading
│  ├─ manager/
│  │  ├─ core.js              # Widget state, previews, app settings, theme switching
│  │  ├─ settings.js          # Customize panel, generated from widget schemas
│  │  └─ themes/              # One .js + .css per manager theme
│  ├─ shared/
│  │  ├─ common.js            # Fonts, widget themes and palettes, appearance, shared widget boot logic
│  │  ├─ widget.css           # Shared widget look (card, pills, buttons, big numbers)
│  │  ├─ widget-themes.css    # Each widget theme's borders, shadows, tiles and labels
│  │  ├─ widget-registry.js   # Every widget's name + settings schema
│  │  ├─ manager.css          # Previews, Customize panel and settings dialog
│  │  ├─ manager-shared.js    # Filtering, preview sizing, themes, desktop miniature
│  │  ├─ clock-shared.js      # Clock defaults, time zones, formatting
│  │  ├─ pomodoro-shared.js   # Pomodoro defaults and timer state machine
│  │  ├─ countdown-shared.js # Countdown settings, target date, time left
│  │  ├─ system-shared.js     # System widget defaults, units, severity, sparklines
│  │  ├─ weather-shared.js    # Weather settings, Open-Meteo requests/parsing, icons
│  │  ├─ calendar-shared.js   # Calendar events, date math, recurrence, time parsing
│  │  ├─ sticky-notes-shared.js # Sticky Notes defaults and note list helpers
│  │  ├─ todo-shared.js       # To-Do defaults and task list helpers
│  │  ├─ habits-shared.js     # Habit Tracker habits, streaks and heatmap grid
│  │  ├─ stopwatch-shared.js  # Stopwatch & Timer settings and state
│  │  ├─ f1-shared.js         # F1 Next Race settings, Jolpica schedule parsing, countdown
│  │  ├─ football-shared.js   # Football Scores settings, ESPN feed parsing, what to fetch next, alerts
│  │  ├─ cricket-shared.js    # Cricket Scores settings, ESPN feed parsing, what to fetch next, alerts
│  │  └─ notch-shared.js      # Notch settings, display modes, now-playing, battery, volume, notification queue
│  ├─ fonts/                  # Bundled open-licensed fonts
│  └─ widgets/
│     ├─ clock.html           # One page per widget
│     ├─ pomodoro.html
│     ├─ countdown.html
│     ├─ system.html
│     ├─ weather.html
│     ├─ calendar.html
│     ├─ sticky-notes.html
│     ├─ todo.html
│     ├─ habits.html
│     ├─ stopwatch.html
│     ├─ f1.html
│     ├─ football.html
│     ├─ cricket.html
│     └─ notch.html
└─ src-tauri/
   ├─ src/main.rs             # Widget registry, windows, tray, saved state
   ├─ src/autostart.rs        # Start with Windows (current user's Run key)
   ├─ src/instance.rs         # One running copy; a second launch shows the first
   ├─ src/logging.rs          # Errors and crashes written to deskly.log
   ├─ src/sampler.rs          # CPU / RAM / temperature sampling (System widget)
   ├─ src/temps.rs            # Temperature parsing and selection (unit-tested)
   ├─ src/media.rs            # Now-playing info and media controls (Notch)
   ├─ src/audio.rs            # System volume through Windows Core Audio (Notch)
   ├─ src/dock_area.rs         # Visible, clickable part of the docked window (Notch)
   ├─ capabilities/           # Window permissions
   └─ tauri.conf.json         # App and manager window configuration
```

## Adding your own widget

Spawning, positions, saved settings, pinning and live updates are all generic,
so a new widget is four small pieces:

1. **`src-tauri/src/main.rs`** — add one entry to the `WIDGETS` list: an id, a
   window title, the page url, a starting size, a first-launch position (moved
   inward on screens too small for it) and
   `top_center` (`false`, unless the widget is docked to the top of the screen
   like the Notch).
2. **`dist/shared/<id>-shared.js`** — the widget's logic, including `merge(saved)`,
   which fills in default settings and repairs bad values.
3. **`dist/widgets/<id>.html`** — the widget itself. Link `shared/widget.css`,
   load `shared/common.js` and then `<id>-shared.js`, and call
   `WidgetCommon.bootstrap({ id, frame, card, onSettings })`. That gives you window
   sizing, dragging, right-click to close and live settings for free. `clock.html`
   and `pomodoro.html` are good starting points.
4. **`dist/shared/widget-registry.js`** and **`dist/index.html`** — in the registry,
   add the widget's name, description, `merge` and a settings schema (sections and
   fields: segmented controls, toggles, sliders, selects, colors, text). Deskly
   builds the Customize panel from it, including the shared appearance section.
   In `index.html`, load `<id>-shared.js` before `widget-registry.js` and add a
   small sample preview (`<template id="p-<id>">`). In `dist/shared/manager-shared.js`,
   give it a group and colors in `META`, and add its icon to `dist/manager/core.js`.

Run `npm test` to check the wiring. A starter template is in
`.claude/skills/widget-authoring/template/`.

Widget settings are free-form JSON owned by the frontend, so adding or changing a
setting never needs a Rust change. If a widget stores things the user *creates* (like
calendar events), list those keys in `preserve` in its registry entry so
"Reset to defaults" keeps them. A widget that needs data only Rust can get (like
the System widget) adds its own `#[tauri::command]` and polls it from its page.

A widget that needs the internet (like Weather) can simply `fetch()` from its page. Keep the last
good response in the widget's settings (`boot.patch({ cache })`) so it survives restarts and works
offline, ignore `cache` when deciding whether settings changed, and back off after failures.
`weather.html` and `weather-shared.js` show the whole pattern.

## Roadmap

- [x] Remember widget positions between launches
- [x] Per-widget settings with live preview
- [x] Generic widget registry
- [x] Pin to desktop
- [x] Redesigned manager: seven themes with live previews, light and dark
- [x] Widget themes: one for all widgets, with a per-widget choice
- [x] System widget: CPU, RAM and temperatures
- [x] Calendar widget with events
- [ ] Calendar: reminders, multi-day events, import/export (.ics)
- [x] Sticky Notes widget
- [x] To-Do widget
- [x] Habit Tracker widget
- [x] Stopwatch & Timer widget
- [x] Countdown widget
- [ ] System widget extras: per-core CPU, GPU load, disk and network
- [x] Weather widget (cached, offline-friendly, rate-limit friendly)
- [x] F1 Next Race widget (cached, offline-friendly, rate-limit friendly)
- [x] Football Scores widget (ESPN feed, favourite teams and leagues only, goal alerts in the Notch)
- [x] Cricket Scores widget (ESPN feed, favourite teams and series only, wicket alerts in the Notch)
- [x] Notch widget: music, battery, volume and Deskly notifications
- [ ] Notch: Windows notifications, hide over full-screen apps, more Deskly widgets sending notifications (calendar, to-do, F1)
- [ ] More network widgets that reuse the same pattern: currency/crypto tickers, stocks
- [ ] Sunrise / sunset line on the clock
- [ ] Real desktop blur (Windows acrylic) option
- [x] Launch on Windows startup
- [ ] Future idea: a macOS-style dock (pinned apps, folders and links, hover magnification, running-app indicators, auto-hide), as an addition to the Windows taskbar rather than a replacement
- [x] Installer releases on GitHub

## Contributing

Issues and pull requests are welcome. If you're planning something big, open an
issue first so we can talk it through. New widgets are a great first contribution.

## Credits

Bundled fonts are licensed under the SIL Open Font License 1.1 (license files in
`dist/fonts/`): [Inter Tight](https://github.com/rsms/inter), [Space Grotesk](https://github.com/floriankarsten/space-grotesk)
and [Manrope](https://github.com/sharanda/manrope), packaged via [Fontsource](https://fontsource.org).

CPU and RAM stats use the [sysinfo](https://github.com/GuillaumeGomez/sysinfo) crate. CPU/GPU temperatures can
come from [LibreHardwareMonitor](https://github.com/LibreHardwareMonitor/LibreHardwareMonitor) (MPL-2.0), which
you run separately. Deskly doesn't bundle or redistribute it.

Weather data is provided by [Open-Meteo.com](https://open-meteo.com) under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (free for non-commercial use), and city search uses
Open-Meteo's geocoding API, built on [GeoNames](https://www.geonames.org) data.

F1 race calendar data comes from the [Jolpica F1 API](https://github.com/jolpica/jolpica-f1), the community-run successor to Ergast. Deskly is not affiliated with Formula 1.

Football and cricket scores, fixtures and results come from ESPN's public data feed. Deskly is not affiliated with ESPN or any league, board or club, and the feed is not an official, supported API.

## License

[MIT](LICENSE)
