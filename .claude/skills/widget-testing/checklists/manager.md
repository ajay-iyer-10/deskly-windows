# Manager window

Setup: `npm run dev`. The window opens at 440×720.

## Gallery
1. Every widget has a card with a preview, name and description; the count at the top matches the "On desktop" badges.
2. **Add** and **Remove** open and close the widget; right-clicking a widget to close it updates the card.
3. Pin button: highlighted when pinned, and the widget goes behind other windows. The Notch has no pin button.
4. Search matches names and descriptions. **On desktop** shows only active widgets, with a message when there are none.
5. A preview takes on its widget's theme, accent, font, opacity and corner radius, also right after relaunch.

## Customize
6. Open from the preview or the sliders button. Back returns to the gallery.
7. **Widget** and **Appearance** tabs; every change applies to the widget and the large preview.
8. Accent: Auto, a swatch and the color picker; the highlighted choice follows.
9. Clock cities, Weather place search and Calendar **Delete all events** work.
10. **Add** / **Remove** at the top matches the gallery. **Reset to defaults** also resets the previews.

## Window
11. Maximize: the gallery uses the full width with at most four larger cards per row. Open a widget: Customize sits beside the gallery, the selected card is outlined, and Back closes it.
12. Switch Windows between light and dark: the manager follows.
13. Tab through the cards and press Enter: focus stays on the button you used.

## Widget placement
Setup: quit Deskly, back up and remove `%APPDATA%\com.deskly.app\widgets_state.json`; set display scaling to 150% (restore both afterwards).
14. Add every widget: each opens fully on screen, above the taskbar. Overlap is expected on small screens.
15. Switch a widget to a larger layout without having dragged it: it stays on screen.
16. Drag a widget, quit and relaunch: it returns where you left it, even if partly off the edge. An undragged widget is placed on screen again.
17. Drag a widget mostly off screen, then click **Reset position** (target icon) on its card: it appears centred, and stays there after a relaunch.
18. Reset a pinned widget: it is unpinned and on top. Cards of removed widgets and the Notch have no reset button.
19. At the default 440px width, the card buttons fit without clipping.

## Installer
Setup: `npm run build`, then run the setup `.exe` from `src-tauri/target/release/bundle/nsis/`. Check the registry with `reg query HKCU\Software\Microsoft\Windows\CurrentVersion\Run /v Deskly`.
20. After the first launch the `Deskly` value exists and points at the installed program.
21. Switch Deskly off in Task Manager's Startup apps, then uninstall: the `Deskly` value is gone from `Run` and from `Explorer\StartupApproved\Run`.
