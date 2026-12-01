# Weather

Run [common.md](common.md) first. Needs an internet connection for the first part.

## Location
1. With no location set, the widget says "Choose a location".
2. Customize → search "Springfield": results show regions so they can be told apart. Click **Use**: the widget loads within a few seconds.
3. Search for something that doesn't exist: "No matches. Try just the city name." and no error.

## Layouts and units
4. Compact: current conditions only. Standard: humidity, wind, rain chance, UV, next 6 hours. Full: adds the 5-day forecast with range bars and sunrise/sunset.
5. °C/°F, km/h/mph and 12h/24h all update instantly without a new download (watch the "updated" time: it doesn't change).
6. The first hour in the strip is highlighted and matches the location's local time, not the PC's (try a city in another time zone).
7. Day and night icons match daylight at the location.

## Updates and limits
8. The ↻ button refreshes right away, then is ignored for 15 seconds.
9. Refresh interval can't be set below 10 minutes.

## Offline
10. Turn Wi-Fi off and press ↻: the last forecast stays with an "Offline · X min ago" badge, and the widget retries on its own (1, 2, 5, then 10 minutes).
11. Quit and relaunch while offline: the cached forecast shows immediately.
12. Turn Wi-Fi back on: the next retry updates it and the badge disappears.
13. Leave it overnight: past days and hours drop off the forecast instead of showing stale "Today".
