# Sticky Notes

Run [common.md](common.md) first. Copy `widgets_state.json` first if you have notes you care about.

## Layouts
1. Standard: numbered note tabs with a **+**, the note, a row of color dots and a **Delete** button.
2. Compact: only the note. No tabs, colors or delete.
3. Text size and Visible lines change the note's look live; a note longer than the visible lines scrolls with a thin scrollbar.
4. Looks right in Light, Dark, Auto and Custom colors, and with a note color picked in each (the tint is light, text stays readable).

## Writing
5. Click the note and type: the text appears, the caret stays put and the widget doesn't flicker or resize on every keystroke.
6. Drag the widget by the card padding or tab row: it moves. Dragging inside the note selects text instead.
7. Right-click inside the note: the normal copy/paste menu appears and the widget stays open. Right-click on the card padding: the widget closes.
8. Paste more than 5,000 characters: the note stops at 5,000.

## Multiple notes
9. **+** adds an empty note, selects it and puts the caret in it. At 12 notes the **+** disappears.
10. Clicking a tab shows that note; the tab hover shows the note's first line.
11. A color dot tints the whole widget and puts a dot on the tab. The first (hollow) dot removes the color.
12. **Delete** on an empty note removes it at once. On a note with text the button says "Click again to delete", reverts after 4 seconds, and a second click removes the note and shows the next one.
13. Deleting the only note empties it instead of removing it.

## Persistence
14. Type, wait a second, quit from the tray and relaunch: the text, colors, tabs and the note that was open come back.
15. Type and close the widget with a right-click on the padding right away: the last words are still there after reopening it.
16. **Reset to defaults** keeps every note (layout, size and appearance go back to defaults).
17. Change a setting in Customize while the note is focused and has text: the note keeps its text and the live preview updates.
18. Corrupt the state file (add a stray character) and relaunch: Deskly starts clean and `widgets_state.corrupt.json` holds the old data.
