# Running Deskly

Step-by-step instructions to run Deskly on your Windows machine.

## 1. One-time setup

1. **Rust** — install from https://rustup.rs (defaults are fine).
2. **C++ build tools** — install "Desktop development with C++" via the
   [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/).
3. **WebView2** — preinstalled on Windows 11 and most Windows 10 machines.
   If it's missing: https://developer.microsoft.com/microsoft-edge/webview2/
4. **Node.js** (LTS) — https://nodejs.org

Deskly needs a recent Rust (1.90 or newer). If you installed Rust a while ago, run
`rustup update` first.

After installing Rust, **close and reopen your terminal** so `cargo` is on your PATH.
Check with:

```
cargo --version
node --version
```

## 2. Run in development

```
git clone https://github.com/ajay-iyer-10/deskly-windows.git
cd deskly-windows
npm ci
npm run dev
```

(Skip the `git clone` line if you already have the code. `npm ci` installs exactly the
versions in the lockfile; see [SECURITY.md](SECURITY.md) before adding or updating packages.)

To run the tests: `npm run test:all`. If you plan to contribute, run
`npm run hooks:install` once to enable the git hooks.

The first run compiles the Rust backend and takes a minute or two. After that,
the Deskly window opens. Click a widget's icon in the bar at the bottom to place it on your desktop.

## 3. Using Deskly

- **The window** shows a miniature of your screen with your widgets where they really are (the
  **Desktop** theme). Drag one to move it on your desktop. It shows the screen the Deskly window is on.
- **Add** a widget by clicking its icon in the bar at the bottom, or use **All widgets** to browse
  previews and search.
- **Customize** — click a widget in the miniature or its icon (see below).
- **Widget theme** — the gear button also sets the look of the widgets themselves: Classic (the
  default), Glass, Showroom, Deck, Command, Cinema, Poster or Neon Vice. A widget can use a different one:
  open it and choose **Theme** on its Appearance tab.
- **Manager theme** — the gear button offers seven looks for this window: Desktop, Showroom, Deck, Command,
  Cinema, Poster and Neon Vice. Your choice is remembered; light or dark follows Windows.
- **Version** — shown under the gear button, with a link to the releases on GitHub. Include it in bug reports.
- **Reset position** (the target button) — brings a lost widget to the middle of the screen.
- **Pin to desktop** (the pin button) — keeps the widget behind your other windows instead of on
  top of them. Handy for things you glance at but don't want covering your work.
- **Drag** a widget with the left mouse button to move it.
- **Right-click** a widget to close it.
- **Close the Deskly window** — it hides to the system tray, and your widgets
  keep running.
- **Tray icon** — right-click it for *Show Deskly* or *Quit*. Quit exits the
  app and closes all widgets.
- **Start with Windows** (under the gear button) — on by default in the installed app.
  At sign-in Deskly starts in the tray without opening its window. Switching it off here or in
  Task Manager's *Startup apps* has the same effect. It is greyed out under `npm run dev`.
  Uninstalling Deskly removes the startup entry.
- **Only one copy runs** — opening Deskly again shows the window of the one already running.
- Widgets you leave active are restored automatically next time you launch,
  in the same spot you left them, with the same pin setting.

## 4. Customizing widgets

Open a widget's settings from the Deskly window. Every change shows up on the widget
and on the preview instantly (add the widget first to see it on your desktop).
Settings are split into a **Widget** tab and an **Appearance** tab, and
**Reset to defaults** at the bottom puts everything back. The previews are samples: they
show your colors, font and shape, not your real data.

Every widget has the same **Appearance** tab: theme ("Same as all widgets" unless you pick
one), color mode (Light / Dark / Auto / Custom colors), accent color, font, size, opacity and
corner radius. "Theme default" as the font, and "Auto" as the accent, follow the theme.
Showroom always draws its large numbers in its own serif at regular weight. Clock, Pomodoro,
Countdown, System and Weather also have a digit weight setting.

**Clock**
- **Layout:** Minimal, Standard, or Dashboard (with the world cities row)
- **Time & date:** 12h/24h, seconds, the on-widget 12h/24h switch, date format
- **World cities:** set a label for your own location (e.g. your city), then add,
  remove and reorder up to 4 more. Type a city (Tokyo, Mumbai) or a time zone
  (Europe/Paris)

**Pomodoro**
- **Layout:** Standard or Compact, with the progress bar on or off in Standard
- **Timer:** focus, short break and long break lengths, and how many focus
  sessions come before a long break
- **Behavior:** auto-start breaks, auto-start focus sessions, chime on/off
- On the widget: click **Start / Pause / Resume**, **Reset**, **Skip**, or switch
  mode with the Focus / Short / Long pill. A skipped focus session doesn't count.
- The dots show your progress toward a long break. If the widget is pinned behind
  your windows you won't see the end-of-session flash, so keep the chime on.
- If the chime is silent after restarting Deskly, click the widget once (Windows
  only lets pages play sound after you've interacted with them).

**Countdown**
- **Set it up:** in Customize, type a label and pick a date and time. Until you do, the widget asks you to.
- **Show:** days only, down to minutes, or down to seconds. With days only it says "Today" on the day.
- **Layout:** Standard (with the target date, 12h or 24h) or Compact.
- **When it ends:** the widget says "Time's up". With the Notch on your desktop it also pops up once; switch that off
  under **When it ends**.
- **Your label and date are kept when you press Reset to defaults.**

**System**
- **Layout:** Standard (CPU and RAM cards with history graphs, plus temperature cards) or Compact.
  The history graphs can be switched off in Standard
- **Sensors:** refresh rate, show/hide temperatures, °C or °F, the temperature that turns the
  number amber (red 10° later), and the LibreHardwareMonitor port
- CPU usage is the average across all cores, like Task Manager. The first reading after
  adding the widget can be off for a second or two while it gets a baseline.
- Numbers turn amber at 85% usage and red at 95%.

**Weather**
- **Location first:** Customize, then search for your city and click **Use** on the right match
  (regions are shown, so you can tell apart places with the same name). Until you pick one, the
  widget just says "Choose a location".
- **Layout:** Compact, Standard or Full (adds the 5-day forecast).
- **Units & time:** °C/°F, km/h/mph, 12h/24h. Changing units or layout never re-downloads anything.
- **Updates:** every 30 minutes by default. The ↻ button on the widget refreshes right away
  (at most once every 15 seconds).
- **Offline:** the last forecast is saved. If you're offline, or Open-Meteo can't be reached, the widget
  keeps showing it with an "Offline · 2 h ago" badge and retries on its own.
- Needs an internet connection the first time, and sends only the coordinates of your chosen place to Open-Meteo.

**Calendar**
- **Add an event:** click a day, press **+ Add**, type a title. Times are optional and forgiving
  (`9`, `930`, `9:30`, `2:30pm`); leave them empty or press **All day** for an all-day event. Pick a color
  and a repeat (none, daily, weekly, monthly, yearly), then **Add event** (or press Enter).
- **Change the day while adding:** just click another day in the grid. In the Agenda layout use the
  arrows next to the date.
- **Edit or delete:** click an event in the list. Delete asks you to click twice. Deleting a repeating
  event deletes the whole series.
- **Navigate:** the arrows move between months; **Today** jumps back.
- **Customize:** Month or Agenda layout, how far ahead the agenda looks, week start (Monday or Sunday),
  week numbers, event dots, 12h/24h.
- **Your events are kept when you press Reset to defaults.** To remove them all, use
  **Customize, Events, Delete all events** (it asks you to click twice).
- While the add/edit form is open, right-clicking the widget won't close it, so you can't lose what you typed.

**Sticky Notes**
- **Write:** click the note and type. It saves a moment after you stop, and again when you click away,
  switch notes or close the widget. Right-clicking inside the note shows the normal copy/paste menu
  instead of closing the widget.
- **More notes:** in the Standard layout use the numbered tabs to switch and **+** to add one (up to 12).
  Pick a color under the note to tint the widget. **Delete** asks you to click twice when the note has
  text; deleting the last note just empties it.
- **Customize:** Standard or Compact layout (Compact shows only the current note), text size, and how
  many lines show before the note scrolls.
- **Your notes are kept when you press Reset to defaults.** They live in Deskly's data file (see
  "Where Deskly stores its data"), so copy it if you want a backup.

**To-Do**
- **Add:** type in the box at the bottom and press Enter (or **Add**). Up to 50 tasks.
- **Finish:** click the circle to tick a task, click again to untick it. The counter and progress bar update.
- **Reorder and delete:** hover a task for the ▲ ▼ arrows and ✕. **Clear done** (Standard layout) removes every ticked task.
- **Customize:** Standard or Compact layout, how many tasks show before the list scrolls, hide completed
  tasks, and automatically remove completed tasks after 1 hour, 1 day or 7 days.
- **Your tasks are kept when you press Reset to defaults.** While there is text in the add box, right-clicking
  the widget will not close it.

**Stopwatch & Timer**
- **Switch:** the **Stopwatch** and **Timer** tabs at the top. Both can run at once; a dot marks the one running on the other tab.
- **Stopwatch:** **Start**, **Lap**, **Pause**, **Reset**. Each lap shows its own time and the total so far.
- **Timer:** pick a preset, press **Start**. In Standard, **−1 / +1 / +5 min** also work while it runs. **Reset** brings
  the presets back.
- **When it ends:** the widget flashes, chimes and tells the Notch. This needs the widget to be open.
- **Customize:** Standard or Compact, your own preset minutes (up to 6, e.g. `2, 7, 45`) and the chime.

**Habit Tracker**
- **Add:** in the Full layout (the default), type a name in the box at the bottom and press Enter. Up to 10 habits.
- **Tick:** click the circle when you've done the habit today. Earlier days can't be changed.
- **Streak:** the days in a row you've done it. An unticked today doesn't break it until the day is over.
- **Heatmap:** hover a square for that day. Click a habit's name to see only that habit, and again for all.
- **Rename:** press **Edit**, click the name and type. It saves as you go and keeps the history.
- **Delete:** press **Edit**, then **Delete** twice. This removes the habit's history too.
- **Customize:** Compact, Standard or Full layout, and how far back the heatmap goes (Auto, 3 or 6 months).
- **Your habits are kept when you press Reset to defaults.**

**F1 Next Race**
- **What it shows:** the next race, a countdown in days, hours and minutes, and (Standard and Full) every session of
  the weekend in your PC's time zone. The next session is highlighted and finished ones are dimmed. While the race
  is on it says "Race under way".
- **Customize:** Compact, Standard or Full layout, count down to the race or to the next session, 12h or 24h, and how
  often to refresh (1 to 24 hours; the schedule rarely changes).
- **Offline:** the schedule is saved. If you're offline, or the schedule service can't be reached, the widget keeps
  counting down and shows "Offline · X ago". It retries by itself after 1, 2, 5 and then 10 minutes, or press ↻.
- **Between seasons:** after the last race it says "Season finished" until the next calendar is published.
- Needs an internet connection the first time. Nothing personal is sent, it only downloads the public race calendar.

**Football Scores**
- **Choose your teams first:** the widget is empty until you do. Open its **Customize** panel in Deskly, search for a team under **Favourite teams** (clubs and national teams) and pick leagues or tournaments from the list under **Favourite leagues** (up to 8 of each).
- **What it shows:** recent results in a scrollable list (a live match is highlighted and goes first, your teams before league matches) and the next three fixtures with kick-off times in your PC's time zone. The widget says "Data from ESPN".
- **Customize:** Full or Compact layout, 12h or 24h, how often to check leagues (15 to 240 minutes), live scores on or off, and Notch alerts for goals, kick-off and full time.
- **What gets downloaded:** only your favourites. Each team's results and fixtures are fetched when you add it and again every few hours, or as soon as one of its matches ends. Leagues load today's matches and the nearest matchdays. While one of your matches is on, its league is checked every minute.
- **Offline:** the last data is saved and shown with "Offline · X ago". It retries after 1, 2, 5 and then 10 minutes, or press ↻ (at most once every 15 seconds).
- **About the data:** it comes from ESPN's public feed. No account or key is needed, but it is not an official service and may change or stop working. If it does, the widget shows its last saved scores and an error. Notch alerts need the Notch widget on your desktop.

**Cricket Scores**
- **Choose your teams first:** the widget is empty until you do. Open its **Customize** panel in Deskly. Under **Favourite teams**, add one of the listed national or IPL teams, or type a name and press **Search**. Under **Favourite series**, pick from the leagues and the series being played now (up to 8 of each).
- **What it shows:** recent results in a scrollable list (a live match is highlighted and goes first, then your teams) and the next three fixtures with start times in your PC's time zone. The widget says "Data from ESPN".
- **Customize:** Test, one-day and T20 on or off, Full or Compact layout, 12h or 24h, how often to check (15 to 240 minutes), live scores on or off, and Notch alerts for wickets and fifties and hundreds (match starts, innings breaks and results are off until you switch them on).
- **What gets downloaded:** only your favourites, a month at a time (last month, this month and next). While one of your matches is on, its series is checked every 20 seconds (every 2 minutes during an innings break, lunch, tea or a rain delay).
- **Good to know:** ESPN has no permanent id for most tours, so a favourite tour stops showing matches once it is over. Follow the team to keep getting them.
- **Offline:** the last data is saved and shown with "Offline · X ago". It retries after 1, 2, 5 and then 10 minutes, or press ↻ (at most once every 15 seconds).
- **About the data:** it comes from ESPN's public feed. No account or key is needed, but it is not an official service and may change or stop working.

**Notch**
- **What it is:** a black pill at the top-center of your main screen, always on top. Hover over it to open it. It can't be dragged or closed with a right-click; turn it off with its button in the manager.
- **Music:** shows what is playing in Spotify, your browser, VLC and other players that appear in the Windows media overlay. The expanded notch has previous, play/pause, next and a progress bar. When the track changes it opens for a moment by itself.
- **Battery and volume:** hover to see the battery level (with time remaining) and a volume slider; click the speaker to mute. The notch also pops up whenever the volume changes. On a desktop PC the battery always reads full and charging, so switch it off in Customize.
- **Notifications:** only Deskly's own for now (Pomodoro tells the notch when a session ends). Windows notifications are not shown.
- **Customize:** compact or standard width, music / battery / volume / notifications on or off, the visualizer, the low-battery level and how long pop-ups stay (1 to 10 seconds).
- **Hiding:** after 10 seconds idle the notch slides up and leaves a thin sliver at the top edge. Hover the sliver to open it; notifications, volume and track changes bring it out too. Change the delay (3 to 60 seconds) or switch it off under **Hiding**. Games in exclusive full screen still cover the notch.

## 5. Temperatures (optional, but needed for real CPU/GPU temps)

CPU and RAM work out of the box. **Temperatures are different:** Windows doesn't let
regular apps read CPU or GPU temperatures (it takes a kernel driver). Deskly gets them
from [LibreHardwareMonitor](https://github.com/LibreHardwareMonitor/LibreHardwareMonitor),
a free open source tool, through its built-in local web server. One-time setup:

1. Download LibreHardwareMonitor from its GitHub releases page and unzip it.
2. Run `LibreHardwareMonitor.exe` **as administrator** (right-click, Run as administrator).
   It needs admin rights to load its sensor driver.
3. In its menu choose **Options, Remote Web Server, Run**. The default port is 8085.
4. Optional: in **Options**, turn on **Run On Windows Startup** and **Start Minimized** so it's
   there after a reboot.

That's it. Add the System widget and the CPU and GPU temperature cards appear within a few
seconds. If you changed LibreHardwareMonitor's port, enter it under **Customize, Sensors**.

Without LibreHardwareMonitor, Deskly shows whatever Windows exposes on its own. That's usually
nothing, or a single generic "System" reading that is not the CPU temperature, and the widget
tells you so.

## 6. Build an installer

```
npm run build
```

The setup `.exe` is created under `src-tauri/target/release/bundle/nsis/`, and the
app itself is `src-tauri/target/release/deskly.exe`.

Earlier builds also produced an `.msi`. If you installed that one, switch **Start
with Windows** off before uninstalling it, as it leaves the startup entry behind.

## 7. Publish a release

A GitHub Actions workflow ([release.yml](.github/workflows/release.yml)) builds the installer:

1. Set the new version in `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` and
   `package.json` (run `cargo check` and `npm install --package-lock-only` so the lockfiles
   follow), and merge it through `develop` into `main`.
2. Tag that commit and push the tag, for example `git tag v0.2.0` then `git push origin v0.2.0`.
3. The workflow runs the tests, builds the installer and attaches it to a **draft** release.
4. Download the installer from the draft and run the
   [release test checklist](docs/release-test-checklist.md). If it passes, publish the release.

The workflow fails if the tag doesn't match the version.

## Troubleshooting

| Problem | Fix |
|---|---|
| `cargo metadata ... program not found` | Rust isn't installed or isn't on PATH. Install it, then restart your terminal. |
| `icon.ico not found` | Make sure `src-tauri/icons/icon.ico` exists (it ships with the repo). |
| Clicking **Add** does nothing after a code change | Stop `npm run dev` and start it again. Rust changes need a rebuild. |
| A widget window seems stuck from an old run | End any leftover `deskly.exe` in Task Manager and relaunch. |
| System widget shows no temperatures | Check LibreHardwareMonitor is running as administrator and **Options, Remote Web Server, Run** is ticked. Test it by opening http://localhost:8085/data.json in a browser: you should see JSON. If you changed the port, set the same one in Customize. |
| Temperatures show but say "SYSTEM TEMP" | That's the generic Windows sensor, not the CPU. Set up LibreHardwareMonitor (section 5) for CPU and GPU. |
| My calendar events are gone | Check `widgets_state.corrupt.json` next to `widgets_state.json` (see "Where Deskly stores its data"). If Deskly ever can't read its data file it keeps a copy there instead of overwriting it, and your events are inside. |
| Weather says "Couldn't reach Open-Meteo" | Check your connection (and any firewall or proxy). It retries by itself after 1, 2, 5 and then 10 minutes, or press ↻. |
| Weather says "Open-Meteo said: ..." | The service rejected the request (for example while it's having issues). Try again later, and check https://status.open-meteo.com. |
| F1 says "Couldn't reach the F1 schedule service" | Check your connection (and any firewall or proxy). It retries by itself after 1, 2, 5 and then 10 minutes, or press ↻. |
| F1 says "Season finished" | The season is over and the next calendar isn't published yet. It switches over by itself once it is. |
| Football says "Add your favourite teams" | Open the widget's Customize panel and add at least one team or league. |
| Football says "Couldn't reach ESPN" | Check your connection (and any firewall or proxy). It retries by itself after 1, 2, 5 and then 10 minutes, or press ↻. If it keeps failing with a message from ESPN, the feed may have changed. |
| Football team search finds nothing | Search with just the name (try the English spelling). National teams are listed by country name. Search needs an internet connection. |
| Cricket says "Add your favourite teams" | Open the widget's Customize panel and add at least one team or series. |
| Cricket says "Couldn't reach ESPN" or "Some matches couldn't be loaded" | Check your connection. ESPN's feed also fails now and then by itself; the widget retries. |
| Cricket team search isn't answering | ESPN's search fails from time to time. Use the listed teams, or try again in a minute. |
| City search finds nothing | Search with just the city name (try the English spelling). Search needs an internet connection. |
| A pinned widget climbs on top of other windows when clicked | Known Windows quirk, let us know. Click the pin button twice (unpin, then pin again) to reset it. |
| Win+D (show desktop) hides pinned widgets | Expected: pinned widgets sit behind windows, they aren't part of the desktop itself. |
| Widget is off screen or hard to find | In the Deskly window, open the widget and click the target icon (**Reset position**). It moves to the middle of the screen and is unpinned. |
| Widget doesn't show after a position change | If you unplug a monitor, Deskly puts the widget back at the default spot (moved inward if the screen is too small for it) on next launch. |
| First build is slow | Normal. Rust compiles all dependencies once; later runs are much faster. |

## Where Deskly stores its data

Which widgets are on, their settings, pin state and positions are saved as
`widgets_state.json` in your Windows app config folder (under `%APPDATA%`, in a
folder named after the app identifier `com.deskly.app`). Delete that file to
reset Deskly to a clean state (this also deletes your calendar events, so copy it first
if you want them). Files saved by earlier Deskly versions are upgraded automatically.
Deskly saves safely (to a temporary file first), and if the data file ever turns out to be
unreadable it keeps a copy as `widgets_state.corrupt.json` rather than replacing it.

Errors and crashes are written to `deskly.log` in the same folder (paste
`%APPDATA%\com.deskly.app` into the File Explorer address bar). Attach it when you report a problem.
Times are in UTC, a repeating error is written at most once an hour, and at 256 KB the file is moved
to `deskly.log.old`. It stays on your PC.
