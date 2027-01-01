# Habit Tracker

Run [common.md](common.md) first. Copy `widgets_state.json` first if you have habits you care about.

## Layouts
1. Full (default): date, "n/m done today", habit list, 26-week heatmap with legend, add box with **Add** and **Edit**.
2. Standard: the same without the add box, with a 16-week heatmap.
3. Compact: habit list and a strip of the last 7 days (today last, outlined). No count or heatmap.
4. With no habits: Full says to add one below; the other layouts say to choose the Full style. No count, heatmap or strip.
5. The heatmap is green in Light, Dark, Auto, Custom colors and every widget theme, with no clipped labels at 50% and 200% size.
6. Customize, History (Standard and Full): 3 months and 6 months change the grid; the squares still fit inside the card.

## Habits
7. Type a name and press Enter or **Add**: it appears unticked with "0 day streak" and the box empties. Spaces only adds nothing.
8. Click the circle: ticked, the count and today's square update, the streak goes up. Click again to undo.
9. Past squares cannot be clicked or changed.
10. Hover a square: a tooltip gives the date and "n of m done".
11. Click a habit name: the heatmap (or strip) shows only that habit and "Showing: name". Click again for all habits.
12. **Edit** turns names into text boxes and shows Delete on each row; Delete asks for a second click; **Done** hides them.
    Renaming keeps the streak and history. A blank name goes back to the old one. A new name survives closing and reopening the widget.
13. With 10 habits, **Add** is disabled and a hint appears.
14. Right-click with text in the add box: the widget stays open. With an empty box: it closes.
15. Left-drag the card moves the widget; clicking buttons never starts a drag.

## Days and persistence
16. With the widget open, set the clock past midnight: within half a minute the ticks clear, and yesterday's square keeps its shade.
17. Skip a day (set the clock two days ahead): streaks go back to 0.
18. Tick, quit from the tray and relaunch: habits and history come back.
19. **Reset to defaults** keeps every habit and its history.
