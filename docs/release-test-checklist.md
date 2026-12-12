# Release test checklist

For testing the installer on a PC or VM **without developer tools** before a release.
Allow about 45 minutes per machine. Copy this file, one copy per machine, and tick as you go.

## Before you start

- Installer: `Deskly_<version>_x64-setup.exe`
- Use a PC or VM that has never had Deskly on it. A fresh Windows user account is the next best thing.
- If something fails, note what you did and what you saw, take a screenshot, and save
  `%APPDATA%\com.deskly.app\deskly.log` (paste the folder path into File Explorer's address bar).

| Field | Value |
|---|---|
| Tester and date | |
| Installer version and commit | |
| Windows version (run `winver`) | |
| Screen resolution and scaling | |
| Number of monitors | |
| Battery (yes / no) | |

## Machines to cover

Across all test machines, cover each of these at least once. One machine can cover several.

- [ ] Windows 11
- [ ] Windows 10
- [ ] 125% or 150% display scaling
- [ ] Two monitors
- [ ] A short screen (768 px tall, or 1080p at 150%)
- [ ] A desktop or VM with no battery

## 1. Install

- [ ] The installer downloads and opens. The app is unsigned, so Windows is expected to warn:
      **More info**, then **Run anyway**. Write down the exact wording for the README.
- [ ] Antivirus does not block or quarantine it
- [ ] It installs without asking for an administrator password
- [ ] On a PC without WebView2 (some Windows 10), the installer gets it (needs internet)
- [ ] Deskly starts without an error about a missing DLL
- [ ] **Settings, Apps, Installed apps** lists Deskly with publisher **Deskly contributors**
- [ ] `deskly.log` exists and has a `Deskly <version> started` line

## 2. Manager window

- [ ] It fits on the screen, with nothing cut off or unreachable
- [ ] Each of the six manager themes opens and looks right (gear button)
- [ ] The preview follows Windows light and dark mode
- [ ] Closing the window hides Deskly to the tray; **Show Deskly** brings it back
- [ ] Starting Deskly again from the Start menu shows the running window, not a second copy

## 3. Widgets

Add each one. Check that it appears fully on screen, shows its content, can be dragged and
closes with a right-click. The Notch is docked, so it is only closed from the manager.

- [ ] Clock: correct local time
- [ ] Pomodoro: start a 1 minute focus session; it chimes and switches to a break
- [ ] System: CPU and RAM move. Without LibreHardwareMonitor, missing temperatures are explained
- [ ] Weather: search for a city and get a forecast
- [ ] Calendar: add an event
- [ ] Sticky Notes: type a note
- [ ] To-Do: add and tick a task
- [ ] F1 Next Race: shows the next race, or that the season is finished
- [ ] Football Scores: add a team; fixtures or results appear
- [ ] Cricket Scores: add a team; fixtures or results appear
- [ ] Notch: play music; the title and controls work, and the volume slider changes the volume

Then, on any few widgets:

- [ ] Customize changes show on the widget straight away
- [ ] Changing the widget theme (gear button) restyles every widget
- [ ] Text is sharp and not clipped at this scaling
- [ ] **Pin to desktop** keeps a widget behind other windows

## 4. Screens

- [ ] The tallest widgets (Calendar, Cricket Scores, Football Scores, in their fullest layout)
      fit on the screen
- [ ] Two monitors: drag a widget to the second one, quit, reopen; it is still there
- [ ] Two monitors: unplug the second one and reopen; the widget is back on the first
- [ ] Two monitors with different scaling: a widget dragged between them stays the right size
- [ ] **Reset position** brings a widget to the middle of the screen

## 5. No battery

- [ ] Notch: a desktop shows a full, charging battery. This is a known issue; check that
      switching Battery off in the Notch's Customize panel removes it

## 6. Restart and offline

- [ ] Restart Windows: Deskly starts in the tray without opening the manager
- [ ] Widgets come back where you left them, with the same settings, notes and events
- [ ] Turn the network off: Weather, F1, Football and Cricket keep their last data and say they are offline
- [ ] Turn it back on: they refresh
- [ ] Leave it running for a few hours, including sleep and wake: the clock is right and widgets still update

## 7. Uninstall

- [ ] Uninstall from **Installed apps** while Deskly is running; it completes
- [ ] No widgets, tray icon or `deskly.exe` process remain
- [ ] Deskly is gone from Task Manager's **Startup apps** after a restart
- [ ] With "delete application data" ticked, `%APPDATA%\com.deskly.app` is removed; unticked, it is kept

## Result

- [ ] **Pass**: no release blockers
- [ ] **Fail**: list the problems below

| # | What happened | Steps to reproduce | Blocks release? |
|---|---|---|---|
| 1 | | | |
