# Stopwatch & Timer

Run [common.md](common.md) first. Add `1` to the preset minutes (it is there by default) and have the Notch open.

## Layouts
1. Standard: tabs, readout, controls; laps list on the Stopwatch tab, progress bar and −1 / +1 / +5 min on the Timer tab.
2. Compact: latest lap as one line; no progress bar or minute buttons.
3. The window grows and shrinks with the lap list and the presets, and scrolling a long lap list doesn't drag the widget.

## Stopwatch
4. Start counts up with moving hundredths; Pause freezes; Resume continues; Reset clears time and laps.
5. Lap adds a row; with three or more, the fastest is green and the slowest red.

## Timer
6. A preset sets the length; Start counts down; Pause, Resume and Reset behave.
7. −1 / +1 / +5 min work before starting and while running.
8. At zero: chime (if on), the widget flashes, the Notch shows "Time's up", "Time's up" stays until the next click.
9. Start the timer and switch to the Stopwatch tab: the dot shows, and at zero it jumps back to the Timer tab.

## Settings
10. Change the preset minutes in Customize: the buttons follow. Chime off: silent.

## Persistence
11. Run both, quit Deskly, relaunch 20 s later: both carry on with the right times.
12. Start a 1 minute timer, quit, relaunch after it would have ended: it is reset, with no chime or alert.
