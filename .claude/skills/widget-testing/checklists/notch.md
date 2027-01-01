# Notch

Run [common.md](common.md) first, but note the notch is docked: it cannot be dragged, pinned or closed with a right-click. Have Spotify (or a browser playing a video) ready, and a laptop if you want to test the battery.

## Docking
1. Open the notch from the manager: a small black pill appears flush with the top edge, centered on the main monitor.
2. Left-drag does nothing. Right-click does nothing. The pin button in the manager has no effect, and it stays above other windows (try maximizing one).
3. Close it from the manager and reopen: it comes back in the same place. Restart Deskly with it open: it comes back.
4. Change Windows display scaling (100% / 150%) or move to a second monitor setup: it stays centered on the primary monitor.

## Music
5. Nothing playing: the idle pill is plain, and hovering shows "Nothing playing".
6. Start a song: the pill opens for a few seconds with cover, title and artist, then settles to the idle pill with the small cover and moving bars.
7. Pause: the bars stop. Resume: they move. Visualizer off in Customize: no bars.
8. Hover: previous / play-pause / next work, the progress bar and times move, and skipping updates the title within a second or so.
9. Switch players (Spotify to a browser tab): the notch follows the active session. A track with no cover shows a plain square.
10. Live streams (no length) show no progress bar and don't break the layout.

## Volume
11. Press the keyboard volume keys: the notch pops up with the speaker icon and level, then goes away after the "stay on screen" time. Windows' own pop-up also appears (expected).
12. Mute: the icon changes and it says "Muted".
13. Hover: dragging the slider changes the real volume and the notch doesn't flicker or snap back while dragging. Clicking the speaker mutes and unmutes.
14. Opening the notch (or restarting Deskly) does not pop the volume HUD by itself.

## Battery
15. On a laptop: the percentage shows in the idle pill and when expanded. Charging shows a bolt and green; at or below the "Low battery at" level it is amber. Unplugging updates it without a restart. Time remaining shows when expanded.
16. Battery off in Customize: it disappears from both.
    On a PC without a battery, no percentage shows in either, with Battery still on.

## Notifications
17. Pomodoro (set a 1-minute focus) finishes: the notch shows "Focus complete / Time for a break." from Pomodoro. Two finishing at once queue one after the other.
18. Notifications off in Customize: nothing appears.

## Layout and appearance
19. Compact and Standard widths: no clipped text with long titles ("..." ellipsis), at 50% and 200% size.
20. Everything off in Customize: hovering shows the "Everything is switched off" message instead of an empty pill.
21. Looks right in Light, Dark, Auto and Custom colors, and at lower opacity.
22. Hover in and out quickly: it doesn't flicker or get stuck open; it closes about a quarter of a second after the pointer leaves.

## Motion
23. Hover in and out, send a notification and change the volume: the pill eases into its new size and back, and the contents fade in. No clipping, no leftover empty area that blocks clicks, and no jump sideways.
24. Hover out while it is still opening: it turns around smoothly. With Windows' animation effects off, it changes at once.

## Hiding and staying on top
25. Leave it idle for 10 seconds: it slides up to a sliver. Hovering the sliver opens it; a notification or volume change brings it out, and it hides again 10 seconds later.
26. "Hide when idle" off: it stays. "Hide after" changes the delay.
27. Open another always-on-top window over it: the notch comes back above within a second. Typing focus never moves to the notch.
