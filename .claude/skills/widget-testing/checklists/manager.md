# Manager window

Setup: `npm run dev`. The window opens at 1060×720 (smaller if the screen is).

## Desktop theme (the default)
1. Widgets appear in the miniature where they are on the screen; the count matches.
2. Drag one: the real widget follows on release and stays there after a relaunch. Dragging past an edge keeps it on screen. The Notch can't be dragged.
3. Drag a real widget: the miniature follows. Resize one by changing its layout: the miniature updates.
4. Dock: clicking an off widget adds it and opens its settings; an on widget just opens them.
5. **All widgets**: previews, search, Add / Remove.
6. At 125% or 150% scaling, and with the manager on a second monitor, positions are still right.

## Every theme (gear button → switch theme)
7. The theme changes at once and is remembered after quitting and relaunching.
8. Add, Remove, pin and Reset position work; right-clicking a widget to close it updates the window.
9. Search and the filters work (Command: arrows, Enter, Ctrl+P, Esc; Cinema: left and right arrows).
10. Customize: **Widget** and **Appearance** tabs; every change applies to the widget and the preview.
11. Clock cities, Weather place search, Football and Cricket favourites and Calendar **Delete all events** work.
12. **Reset to defaults** also resets the previews.
13. At the minimum width (400px) nothing is clipped or overlapping.
14. Switch Windows between light and dark: the window follows.
15. **Start with Windows** in the settings dialog (greyed out under `npm run dev`).
16. The settings dialog shows the version, and **Releases on GitHub** opens the releases page in the browser.

## Widget placement
Setup: quit Deskly, back up and remove `%APPDATA%\com.deskly.app\widgets_state.json`; set display scaling to 150% (restore both afterwards).
17. Add every widget: each opens fully on screen, above the taskbar. Overlap is expected on small screens.
18. Switch a widget to a larger layout without having dragged it: it stays on screen.
19. Drag a widget, quit and relaunch: it returns where you left it, even if partly off the edge. An undragged widget is placed on screen again.
20. Drag a widget mostly off screen, then click **Reset position** (target icon) in the manager: it appears centred, and stays there after a relaunch.
21. Reset a pinned widget: it is unpinned and on top. Removed widgets and the Notch have no reset button.

## Installer
Setup: `npm run build`, then run the setup `.exe` from `src-tauri/target/release/bundle/nsis/`. Check the registry with `reg query HKCU\Software\Microsoft\Windows\CurrentVersion\Run /v Deskly`.
22. After the first launch the `Deskly` value exists and points at the installed program.
23. Switch Deskly off in Task Manager's Startup apps, then uninstall: the `Deskly` value is gone from `Run` and from `Explorer\StartupApproved\Run`.
