# Cricket Scores

Run [common.md](common.md) first. Needs an internet connection. The data is ESPN's unofficial public feed, so if something looks wrong, open the URL in a browser to see whether the feed itself changed (a team's month: `site.web.api.espn.com/apis/v2/scoreboard/header?sport=cricket&team=6&dates=YYYYMM`).

## Empty until you choose
1. Add the widget with no favourites: it says "Add your favourite teams" and no "Offline" badge appears when you are offline.
2. Remove every favourite: the widget goes back to the empty message.

## Favourites
3. The built-in teams are listed before you type. Typing "mumbai" filters them at once; **Search** adds ESPN's results. **Add** puts a team in the list, then shows "Added"; ✕ removes it.
4. Series lists the leagues and the series being played now; typing filters. The 9th favourite of either kind can't be added.
5. Adding a team fills the widget within a few seconds. **Reset to defaults** keeps both favourite lists.

## What shows
6. Results: live match first, then your teams, newest first. Each side has its own score line and the line underneath says how it stands or who won.
7. "Next up" shows three fixtures with local start time and Today / Tomorrow / weekday / date. 12h/24h switches without a download.
8. Switching a format off (Test, One-day, T20) hides those matches at once; switching it on brings them back.

## Layouts
9. Full: crests, series names, overs, ★ marks, "Updated hh:mm". Compact: short team names, no crests, series names or overs.
10. The results list scrolls with the mouse wheel and keeps its position when the minute ticks. Dragging it doesn't move the window.
11. Looks right in Light, Dark, Auto and Custom colors; long names ellipsize at 50% and 200% size.

## Live and alerts (needs a match in progress)
Not yet run: built against ESPN's data shapes but never watched ball by ball. Tick them off in the Cricket Scores row of `TODO.md` once done.
12. A live match is highlighted with a pulsing red dot ("Live", "Day 3", "Innings break", "Day 3 · Stumps") and its score changes within a minute or so.
13. With the Notch open, a wicket pops up "Wicket · <batter>" with how they got out and the score, and a batter's milestone "50 · <batter>"; a team passing one reads "150 up · India"; all with 🏏, centred. **Fifties and hundreds** off stops both kinds. No alerts for fours and sixes. Where ESPN has no ball-by-ball data, a wicket reads "Wicket · India 142/4 (16.2 ov)". Innings break, result and match start follow their toggles and are off by default. Nothing for non-favourites or right after a restart.
14. When a match ends, it moves to a finished result within a couple of minutes without pressing ↻.

## Updates and offline
15. ↻ refreshes everything, then is ignored for 15 seconds.
16. Turn Wi-Fi off and press ↻: scores stay with an "Offline · X min ago" badge. Relaunch while offline: cached scores show at once. Wi-Fi back on: the badge disappears.
