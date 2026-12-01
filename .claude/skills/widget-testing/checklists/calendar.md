# Calendar

Run [common.md](common.md) first. Copy `widgets_state.json` first if you have events you care about.

## Layouts
1. Month: 6-week grid that never changes height between months, today highlighted, the event list for the selected day.
2. Agenda: upcoming events for the look-ahead period, grouped by day ("Today", "Tomorrow", then dates).
3. Week starts on Monday / Sunday; week numbers and event dots toggle (Month only).

## Adding and editing
4. Click a day, **+ Add**, type a title, press Enter: an all-day event appears.
5. Times: `9`, `930`, `2:30pm` are accepted and shown in the chosen 12h/24h format. `25` or an end before the start shows a clear message and keeps the form open.
6. While the form is open, clicking another day changes the event's day (Month) or the arrows do (Agenda).
7. While the form is open, right-click does **not** close the widget.
8. Colors and repeats (daily, weekly, monthly, yearly) show on the right days. A monthly event on the 31st shows on the last day of shorter months; a Feb 29 yearly event shows on Feb 28 in other years.
9. Click an event to edit it. Delete needs a second click and removes the whole series for a repeating event.

## Navigation
10. Arrows move between months; **Today** jumps back.

## Persistence
11. Events survive a restart.
12. **Reset to defaults** keeps the events. **Customize → Events → Delete all events** asks twice, then removes them.
13. Corrupt the state file (add a stray character) and relaunch: Deskly starts clean and `widgets_state.corrupt.json` holds the old data.
