# Clock

Run [common.md](common.md) first.

## Layouts
1. Minimal: time and date only, centered, no 12h/24h pill.
2. Standard: time, date and the pill.
3. Dashboard: adds your city name, the long time zone name and the world cities row. Your own city is highlighted in the accent color.

## Time & date
4. Seconds on and off: the time resizes to fill the card either way.
5. 12h shows AM/PM; 24h doesn't. Clicking the pill on the widget switches it and the Customize panel follows.
6. The seconds tick in step with the Windows clock (no visible lag).
7. Date formats: long, short, numeric, hidden (the row stays tidy when hidden).

## World cities
8. Add "Tokyo", "mumbai" and "Europe/Paris": each resolves to the right city and time. A nonsense name ("Atlantis") is rejected with a message.
9. At 4 cities the add box is disabled. Remove and reorder work and update the widget live.
10. UTC offsets are right, including half-hour zones (Kolkata shows UTC+5:30). Day/night icons match local daylight.
11. Set the home label (e.g. "Thane"): it replaces the derived city name.

## Edge cases
12. Leave it running over a minute and an hour change: no jumps or skipped seconds.
