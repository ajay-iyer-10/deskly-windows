# Deskly design rules

Deskly widgets are small, calm, readable at a glance, and look like one family. When unsure, copy what `clock.html` and `weather.html` do.

## Product principles

- **Glanceable first.** One primary value per widget (the time, the countdown, the temperature) in a big number. Everything else is secondary and smaller.
- **Offline by default.** Only use the network when the widget's whole purpose needs it, and keep showing the last good data when it isn't available.
- **Free and private.** No accounts, API keys, analytics or tracking. Send a service only what it needs (Weather sends coordinates, nothing else).
- **Out of the way.** No popups, no sounds unless the user turns them on (Pomodoro's chime is the exception, and it can be switched off), no animations that loop forever.
- **Customizable without clutter.** Settings live in the Customize panel, not on the widget. On-widget controls only for things used constantly (Pomodoro start/pause, the clock's 12h/24h pill).

## Structure

```html
<div id="frame"><div class="card" id="card">…</div></div>
```

- `#frame` is measured to size the OS window. Its padding leaves room for the card shadow. Never give `#frame` or `body` a fixed size.
- `.card` width comes from `--card-w`, set to `LAYOUT_WIDTH_REM[S.layout] + "rem"`. Height is whatever the content needs, so the window grows and shrinks with the content.
- Every widget offers 2–3 layouts (e.g. `compact` / `standard` / `full`). Smaller layouts drop secondary info rather than squeezing it.

## Widget themes

Every widget must look right in all the themes in `WidgetCommon.SKINS`. Palettes and default fonts are
there; borders, shadows, tiles and labels are in `dist/shared/widget-themes.css`, which targets the
shared class names (`.stat`, `.tile`, `.task`, `.muted`, ...). Give a new tile or label one of those
names, or add its selector to each theme, and add the widget's `--h` / `--pc` colour there. A page
links `widget-themes.css` after `widget.css` and passes `onTheme: applyAppearance` to `bootstrap`.

## Theme tokens (from `widget.css`, set by `WC.applyAppearance`)

| Token | Use |
|---|---|
| `rgb(var(--bg) / var(--alpha))` | Card background (this is what honors the Opacity setting) |
| `rgb(var(--fg))` | Primary text |
| `rgb(var(--fg) / .55)` (`.muted`) | Secondary text; `/ .06`–`.08` for inset tiles and pill tracks |
| `rgb(var(--accent))` + `rgb(var(--accent-fg))` | Active/highlighted element and the text on it |
| `var(--radius)` | Card corners; inner tiles use a smaller fixed radius (`.9rem`) |
| `var(--font)`, `var(--fw)` | Font family and big-number weight |

- **Never hard-code** UI colors, fonts or font sizes in px. Everything is in `rem` so the Size setting scales it.
- Fixed colors are allowed only for **meaning**: weather icons, sun/moon, the calendar's event colors, and severity (amber/red for warn/hot). They must read on both light and dark cards.
- Must look right in Light, Dark, Auto (follows Windows, listen to `matchMedia("(prefers-color-scheme: dark)")` changes) and Custom colors.

## Typography

- Bundled fonts only (Inter Tight, Space Grotesk, Manrope, plus Segoe UI as "System"). No Google Fonts or other remote assets.
- Big numbers use `.time` with `WC.digitsHtml(str)` so every digit sits in a fixed-width cell and nothing jiggles as it ticks. Size them with `C.timeSizeRem(S, cardRem, digits, colons, extraEm)` so they exactly fill the card.
- Labels are short, in sentence case ("Short break", not "SHORT BREAK"). Weights are 500 and 700 only.

## Shared components

`.pill` (segmented on-widget toggle, `button.on` = active), `.btn` / `.btn.primary`, `.muted`. Reuse these before inventing new controls.

## Interaction

- Left-drag anywhere on the card moves the window. Anything clickable must be a `button`/`input`/`select`/`textarea` or carry `data-nodrag`, or clicking it will start a drag instead.
- Right-click closes the widget (except inside text fields). If the widget holds unsaved input, block it with `allowClose`.
- Destructive actions on the widget need a second click to confirm ("Delete" → "Click again to delete").
- Text the user can't select (`user-select: none` is global) except in inputs.

## Wording

Plain, friendly and specific: "Choose a location", "Offline · 2 h ago", "The end has to be after the start." Say what to do next, not just what went wrong. No exclamation marks, no jargon.
