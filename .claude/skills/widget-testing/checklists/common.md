# Checks for every widget

Setup: `npm run dev`, open the manager, click **Add** on the widget.

## Window
1. The widget appears within about a second, at its saved spot (first launch: its default spot), without flashing at the wrong size.
2. The window hugs the card: no clipped shadow or content, no empty transparent area that blocks clicks.
3. Left-drag on an empty part of the card moves it. Clicking buttons or fields does not start a drag.
4. Right-click on the card closes it, and the manager's button switches back to **Add**.
5. **Pin to desktop** on: other windows cover the widget. Off: the widget stays on top.

## Appearance (Customize → Appearance)
6. Light, Dark, Custom (pick a dark background and light text) and Auto all look right. With Auto, switching the Windows theme updates the widget live.
7. Accent: Auto and a bright color (e.g. yellow). Text on the accent stays readable.
8. Each font and both digit weights. Big numbers don't jiggle as they change.
9. Size at 50%, 100% and 200%: nothing clipped or overlapping, the window resizes to fit.
10. Opacity at 20% (the card turns see-through, the text stays solid) and corner radius at 0 and 40.
11. Every layout of the widget at 100% size.
12. **Reset to defaults** restores the defaults and keeps any user-created content.

## Persistence
13. Change a few settings, move the widget, pin it, then quit from the tray and relaunch: the widget reopens in the same place with the same settings and pin state.
14. Close the manager window: the widget keeps running. Tray → **Show Deskly** brings the manager back.
