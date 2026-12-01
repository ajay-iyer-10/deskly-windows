# Pomodoro

Run [common.md](common.md) first. Set Focus, Short and Long to 1 minute and sessions before a long break to 2 to keep this quick.

## Layouts
1. Standard: mode pill, big countdown, progress bar (can be switched off), session dots, today's count.
2. Compact: just the essentials, no progress bar option.

## Timer
3. Start counts down from 01:00 and the button turns into Pause. Pause freezes it; Resume continues from the same second.
4. Reset puts the current mode back to its full length.
5. When focus ends: chime plays (if on), the widget flashes, it moves to Short break, one session dot fills, today's count goes up.
6. After 2 focus sessions the next break is Long. After the long break the dots reset.
7. Skip during focus moves to the break without counting the session.
8. Clicking Focus / Short / Long in the pill switches mode and resets that timer.

## Behavior settings
9. Auto-start breaks: the break starts by itself after focus. Auto-start focus: focus starts after a break.
10. Chime off: silent. Chime on after a restart: silent until you click the widget once (expected, Windows rule).
11. Changing a length while the timer is idle updates the display; changing it mid-session doesn't break the running countdown.

## Persistence
12. Start a timer, quit Deskly, relaunch 20 s later: it's still running with the right remaining time.
13. Start a timer, quit, relaunch after it would have ended: it has moved on to the next mode, is not running, and the session counted.
14. Today's count resets the next day.
