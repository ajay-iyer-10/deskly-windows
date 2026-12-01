# To-Do

Run [common.md](common.md) first. Copy `widgets_state.json` first if you have tasks you care about.

## Layouts
1. Standard: "n of m done" counter, progress bar, **Clear done** (only when something is ticked), the task list and the add box. Hovering a task shows ▲ ▼ and ✕.
2. Compact: counter, list and add box only. Hovering a task shows just ✕.
3. Visible tasks changes how tall the list is live; a longer list scrolls with a thin scrollbar.
4. Looks right in Light, Dark, Auto and Custom colors; ticked tasks are struck through and dimmed but still readable.

## Tasks
5. Type in the add box and press Enter or **Add**: the task appears at the bottom, the box empties and keeps focus, and the list scrolls to it. Empty or spaces-only text adds nothing.
6. Click the circle: the task is ticked, struck through, the counter and bar update. Click again to untick.
7. ▲ / ▼ move a task one place; the first task has no ▲ and the last no ▼. With "Hide completed" on, a move skips the hidden tasks.
8. ✕ deletes at once. **Clear done** removes every ticked task at once.
9. Drag the widget by the card padding or header: it moves. Clicking buttons never starts a drag.
10. Right-click on the padding with text in the add box: the widget stays open. With an empty box: it closes. Right-click inside the box: the normal copy/paste menu.
11. Add tasks up to 50: the Add button disables and a "list is full" hint appears. Paste text over 140 characters: it stops at 140.
12. A very long task wraps onto several lines without clipping, at 50% and 200% size too.

## Completed tasks
13. Customize, Hide completed tasks: ticked tasks leave the list at once but the counter still counts them. With everything ticked the list says how many are hidden.
14. Customize, Remove completed tasks, "After 1 hour": tick a task, set the system clock forward an hour (or edit `doneAt` in the state file), reopen: it is gone. Unticked tasks are never removed.

## Persistence
15. Add, tick, reorder, quit from the tray and relaunch: everything comes back in the same order.
16. Add a task and right-click close straight away: it is still there after reopening.
17. **Reset to defaults** keeps every task (layout, hiding and appearance go back to defaults).
18. Change a setting in Customize while text is typed in the add box: the text stays and the live preview updates.
19. Corrupt the state file (add a stray character) and relaunch: Deskly starts clean and `widgets_state.corrupt.json` holds the old data.
