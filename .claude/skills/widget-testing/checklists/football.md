# Football Scores

Run [common.md](common.md) first. Needs an internet connection. The data is ESPN's unofficial public feed, so if something looks wrong, open the URL in a browser to see whether the feed itself changed (team results: `site.api.espn.com/apis/site/v2/sports/soccer/all/teams/<id>/schedule`). Live behavior can only be seen while a match is on. To fake it, edit a cached match's `state` to `in` (and `clock`) in `widgets_state.json` while Deskly is closed.

## Empty until you choose
1. Add the widget with no favourites: it says "Add your favourite teams" and no request is made (check with the network tab or by going offline: no "Offline" badge appears).
2. The Customize panel opens with the Favourites section first and the note about ESPN's unofficial feed. Remove every favourite: the widget goes back to the empty message.

## Favourites
3. Search "Arsenal" under teams: results list with the league name. **Add** puts it in the list, a second **Add** is disabled ("Added"), ✕ removes it. Searching fewer than 3 letters shows a message and sends nothing. A national team ("India", "Brazil") can be added too.
4. Under leagues, typing "champ" filters the built-in list instantly (no request); **Add** works the same way. The 9th favourite of either kind can't be added.
5. Adding a team fills the widget within a couple of seconds (results first or fixtures first, whichever arrives first). Adding a second team does not reload the first (the "Updated" time of existing data doesn't jump back).
6. **Reset to defaults** keeps both favourite lists.

## What shows
7. A favourite team's results include every competition it plays in (league and cup), newest first, with its own matches before other league matches. Matches of your teams are starred.
8. "Next up" shows three fixtures with local kick-off time and Today / Tomorrow / weekday. 12h/24h switches without a download.
9. A favourite league shows today's matches and the nearest matchdays before and after. Tournaments (Champions League, World Cup) show their matches best through your favourite teams.
10. A team with no matches coming up says so; postponed matches are not listed as upcoming.

## Layouts
11. Full: crests, competition names, ★ marks, "Updated hh:mm". Compact: three-letter team names, no crests or competition, narrower card.
12. About three and a half result rows show; the list scrolls with the mouse wheel and keeps its scroll position when the minute ticks. Dragging the scroll bar doesn't move the window; dragging anywhere else does.
13. Looks right in Light, Dark, Auto and Custom colors; long names ellipsize and don't clip at 50% and 200% size. The live row has a pulsing red dot.

## Live and alerts (needs a match in progress)
Not yet run: these were built against ESPN's data shapes but never watched during a real match. Run them at the next match of a favourite team, and tick them off in the Football Scores row of `TODO.md` once done.
14. A live match shows the minute (counts up between checks), HT at half time, and finishes as "FT" (or "PEN"/"AET").
15. With the Notch open, a goal for a favourite pops up "Goal · Home 1–0 Away" with the league; full time and kick-off alerts follow their toggles. Nothing pops up for non-favourites, and none appear right after a restart (old cached data).
16. Turn **Alert in the Notch** off: no alerts. Turn **Live scores** off: scores only change on the normal checks.
17. When a match ends, the teams' results refresh within a minute or two without pressing ↻.

## Updates
18. ↻ refreshes everything now, then is ignored for 15 seconds.
19. "Check leagues every" can't go below 15 min or above 240 min.

## Offline
20. Turn Wi-Fi off and press ↻: scores stay with an "Offline · X min ago" badge and retry by themselves (1, 2, 5, then 10 minutes).
21. Quit and relaunch while offline: the cached scores show immediately.
22. Turn Wi-Fi back on: the next retry updates it and the badge disappears.
