/* Code shared by every Deskly widget and the manager window.
   The pure functions here are unit-tested in Node; the DOM helpers
   (applyAppearance, bootstrap) only run inside a widget page. */
(function (root) {
  "use strict";

  const FONTS = {
    "inter-tight":   { label: "Inter Tight",   css: '"Inter Tight","Segoe UI",sans-serif' },
    "space-grotesk": { label: "Space Grotesk", css: '"Space Grotesk","Segoe UI",sans-serif' },
    "manrope":       { label: "Manrope",       css: '"Manrope","Segoe UI",sans-serif' },
    "system":        { label: "System (Segoe UI)", css: '"Segoe UI Variable Display","Segoe UI",sans-serif' },
    "sitka":         { label: "Sitka (serif)", css: '"Sitka Text","Sitka",Georgia,serif' }
  };

  // Measured digit/colon cell widths (em), so big numbers never jiggle.
  const FONT_METRICS = {"inter-tight": {"500": {"cell": 0.581, "colon": 0.28}, "700": {"cell": 0.623, "colon": 0.325}}, "space-grotesk": {"500": {"cell": 0.613, "colon": 0.296}, "700": {"cell": 0.616, "colon": 0.318}}, "manrope": {"500": {"cell": 0.595, "colon": 0.334}, "700": {"cell": 0.625, "colon": 0.363}}, "system": {"500": {"cell": 0.53, "colon": 0.27}, "700": {"cell": 0.54, "colon": 0.28}}, "sitka": {"500": {"cell": 0.64, "colon": 0.355}, "700": {"cell": 0.645, "colon": 0.378}}};

  // ---------- widget themes ----------
  // A theme supplies the palette and default font here; shapes, borders and shadows
  // are in widget-themes.css. Colours are [background, text, accent, text on accent].
  // radiusK scales the Corner radius setting, so the slider still works in every theme.
  const skin = (label, blurb, font, radiusK, light, dark) => ({ label, blurb, font, radiusK, light, dark });
  const SKINS = {
    classic:  skin("Classic", "The original Deskly look", "inter-tight", 1,
      [[238, 238, 238], [17, 17, 17]], [[24, 24, 24], [245, 245, 245]]),
    desktop:  skin("Glass", "Translucent cards, soft depth, blue accent", "manrope", 0.93,
      [[255, 255, 255], [15, 21, 32], [47, 91, 255], [255, 255, 255]], [[22, 27, 48], [238, 241, 250], [124, 150, 255], [10, 15, 34]]),
    showroom: skin("Showroom", "Gallery paper, serif numbers, hairlines", "sitka", 0.27,
      [[250, 247, 241], [27, 26, 23]], [[29, 27, 24], [241, 236, 226]]),
    deck:     skin("Deck", "Hardware unit with dark screens and orange keys", "space-grotesk", 0.57,
      [[235, 234, 230], [23, 24, 26], [255, 90, 31], [23, 7, 0]], [[32, 34, 38], [233, 232, 227], [255, 90, 31], [23, 7, 0]]),
    command:  skin("Command", "Flat, 1px lines, tight corners", "system", 0.37,
      [[251, 251, 250], [22, 23, 26], [75, 69, 229], [255, 255, 255]], [[14, 15, 17], [236, 236, 238], [198, 244, 50], [21, 25, 10]]),
    cinema:   skin("Cinema", "A rich gradient in each widget's own colour", "space-grotesk", 1.17,
      [[255, 250, 246], [23, 18, 15]], [[30, 18, 14], [255, 255, 255], [255, 255, 255], [17, 17, 17]]),
    poster:   skin("Poster", "Ink outlines, offset shadow, a colour band", "space-grotesk", 0.73,
      [[255, 253, 246], [20, 18, 16]], [[33, 30, 24], [246, 234, 208]]),
    vice:     skin("Neon Vice", "Sunset neon with a gradient edge and glow", "space-grotesk", 0.85,
      [[255, 250, 245], [55, 22, 74], [214, 24, 122], [255, 255, 255]], [[34, 16, 58], [255, 240, 250], [255, 72, 166], [36, 0, 24]])
  };
  const SKIN_IDS = Object.keys(SKINS);

  // the theme every widget uses unless it picks its own (set from the manager)
  let allSkin = "classic";
  const setAllSkin = (id) => (allSkin = SKINS[id] ? id : "classic");
  const getAllSkin = () => allSkin;
  const skinOf = (S) => SKINS[S.skin] ? S.skin : allSkin;
  const fontOf = (S) => FONTS[S.font] ? S.font : SKINS[skinOf(S)].font;

  const APPEARANCE_DEFAULTS = {
    skin: "all",              // "all" (same as every widget) or a theme id from SKINS
    theme: "light",           // colour mode: light | dark | auto | custom
    accent: "auto",           // "auto" or a hex color
    customBg: "#eeeeee",
    customText: "#111111",
    font: "auto",             // "auto" (the theme's font) or a FONTS key
    fontWeight: 700,          // 500 | 700
    scale: 90,                // percent
    opacity: 100,             // percent
    radius: 24                // px at 100% scale
  };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const num = (v, fallback) => (typeof v === "number" && isFinite(v)) ? v : fallback;

  // Fixes up any appearance values that are missing or out of range.
  function normalizeAppearance(S) {
    if (S.skin !== "all" && !SKIN_IDS.includes(S.skin)) S.skin = "all";
    if (S.font !== "auto" && !FONTS[S.font]) S.font = "auto";
    if (S.fontWeight !== 500 && S.fontWeight !== 700) S.fontWeight = 700;
    if (!["light", "dark", "auto", "custom"].includes(S.theme)) S.theme = "light";
    S.scale = clamp(num(S.scale, 90), 50, 200);
    S.opacity = clamp(num(S.opacity, 100), 20, 100);
    S.radius = clamp(num(S.radius, 24), 0, 40);
    return S;
  }

  // ---------- colors ----------
  function hexToRgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || "").trim());
    if (!m) return [17, 17, 17];
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function luminance(rgb) {
    const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
  }
  function readableOn(rgb) { return luminance(rgb) > 0.4 ? [17, 17, 17] : [255, 255, 255]; }
  const triple = rgb => rgb.join(" ");

  function resolveTheme(S, prefersDark) {
    let t = S.theme;
    if (t === "auto") t = prefersDark ? "dark" : "light";
    const look = SKINS[skinOf(S)];
    const custom = t === "custom";
    const [bg, fg, ownAccent, ownAccentFg] = custom ? [hexToRgb(S.customBg), hexToRgb(S.customText)] : look[t === "dark" ? "dark" : "light"];
    const accent = S.accent === "auto" ? (ownAccent || fg) : hexToRgb(S.accent);
    const accentFg = S.accent === "auto" ? (ownAccentFg || bg) : readableOn(accent);
    return { bg: triple(bg), fg: triple(fg), accent: triple(accent), accentFg: triple(accentFg) };
  }

  // ---------- big-number rows ----------
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  }

  // "08:15" -> fixed-width cells
  function digitsHtml(str) {
    let out = "";
    for (const ch of str) out += ch === ":" ? '<span class="c">:</span>' : '<span class="d">' + ch + "</span>";
    return out;
  }

  // Font size (rem) at which a row of `digits` digits + `colons` colons exactly
  // fills a card of cardRem width (minus its 1.6rem side padding).
  function timeSizeRem(S, cardRem, digits, colons, extraEm) {
    const m = FONT_METRICS[fontOf(S)][S.fontWeight];
    const em = digits * m.cell + colons * m.colon + (extraEm || 0);
    return Math.min((cardRem - 3.2) / em, 9);
  }

  // ---------- short screens ----------
  // A widget taller than the screen can't be scrolled or dragged to reach the rest,
  // so it is drawn smaller than its Size setting until it fits. Everything in a
  // widget is sized in rem, so shrinking the base font size shrinks all of it.
  const MIN_FIT = 0.4;

  // The factor to draw at, given the height measured while drawn at `current`.
  // Small gains are ignored, so the size can't flicker between two values.
  function screenFit(height, available, current) {
    if (!(height > 0) || !(available > 0)) return current;
    const next = clamp(current * available / height, MIN_FIT, 1);
    if (height > available) return next;
    return next === 1 || next > current * 1.05 ? next : current;
  }

  let basePx = 16;   // the font size the Size setting asks for
  let fit = 1;
  const applyFontSize = () => (document.documentElement.style.fontSize = (basePx * fit) + "px");

  // ---------- DOM: appearance ----------
  function applyAppearance(S, prefersDark) {
    const el = document.documentElement;
    const t = resolveTheme(S, prefersDark);
    const font = fontOf(S), look = skinOf(S);
    const m = FONT_METRICS[font][S.fontWeight];
    el.dataset.skin = look;
    el.dataset.mode = luminance(t.bg.split(" ").map(Number)) > 0.4 ? "light" : "dark";
    el.toggleAttribute("data-custom", S.theme === "custom");
    el.toggleAttribute("data-accent", S.accent !== "auto");
    basePx = 16 * S.scale / 100;
    applyFontSize();
    el.style.setProperty("--bg", t.bg);
    el.style.setProperty("--fg", t.fg);
    el.style.setProperty("--accent", t.accent);
    el.style.setProperty("--accent-fg", t.accentFg);
    el.style.setProperty("--alpha", S.opacity / 100);
    el.style.setProperty("--radius", (S.radius * SKINS[look].radiusK / 16) + "rem");
    el.style.setProperty("--fw", S.fontWeight);
    el.style.setProperty("--font", FONTS[font].css);
    el.style.setProperty("--cell", m.cell);
    el.style.setProperty("--colon", m.colon);
  }

  // ---------- DOM: the boilerplate every widget needs ----------
  // opts: { id, frame, card, onSettings(settings, isInitial, isReset), onTheme?(), allowClose?(),
  //         draggable?: false, closable?: false }
  // - sizes the OS window to fit `frame` (via resize_widget)
  // - drag to move, right-click to close (each can be turned off for docked widgets)
  // - loads saved settings, then keeps them live via "widget-settings" events
  function bootstrap(opts) {
    const { invoke } = window.__TAURI__.core;
    const { listen } = window.__TAURI__.event;
    const appWindow = window.__TAURI__.window.getCurrentWindow();
    const id = opts.id;

    let queued = false;
    function scheduleResize() {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        const r = opts.frame.getBoundingClientRect();
        const next = screenFit(Math.ceil(r.height), window.screen.availHeight, fit);
        if (Math.abs(next - fit) > 0.001) {
          fit = next;
          applyFontSize();
          scheduleResize();   // measure again before sizing the window
          return;
        }
        invoke("resize_widget", { id, width: Math.ceil(r.width), height: Math.ceil(r.height) })
          .catch(e => console.error("Deskly: failed to size the widget:", e));
      });
    }
    new ResizeObserver(scheduleResize).observe(opts.frame);
    window.addEventListener("resize", scheduleResize);   // e.g. moved to a screen with other scaling

    document.documentElement.dataset.widget = id;   // widget-themes.css gives some widgets their own colour

    // repaint after a theme change: a widget's onSettings may see nothing new in its settings
    const restyle = () => { if (opts.onTheme) opts.onTheme(); };

    listen("widget-settings", (e) => {
      const p = e.payload;
      if (p && p.id === id) { opts.onSettings(p.settings || {}, false, !!p.reset); restyle(); }
    });
    listen("widget-theme", (e) => { setAllSkin(e.payload); restyle(); });

    // never start a drag from something you click or type into
    if (opts.draggable !== false) {
      opts.card.addEventListener("mousedown", (e) => {
        if (e.button !== 0 || (e.target.closest && e.target.closest("button, input, select, textarea, [data-nodrag]"))) return;
        appWindow.startDragging();
      });
    }

    // right-click closes the widget, except inside text fields (leave the normal
    // paste/copy menu alone) and while the widget says it's busy (allowClose() === false)
    window.addEventListener("contextmenu", (e) => {
      const t = e.target;
      if (t && t.closest && t.closest("input, textarea")) return;
      e.preventDefault();
      if (opts.closable === false) return; // docked widgets (the notch) are closed from the manager
      if (opts.allowClose && !opts.allowClose()) return;
      invoke("set_widget_active", { id, active: false });
    });

    // the theme first, so the saved settings are never drawn in the wrong one
    invoke("get_widget_theme").then(setAllSkin).catch(() => {})
      .then(() => invoke("get_widget_settings", { id }))
      .then(s => { opts.onSettings(s || {}, true, false); restyle(); })
      .catch(e => console.error("Deskly: failed to load the widget:", e));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(scheduleResize);

    return {
      scheduleResize,
      patch: (patch) => invoke("patch_widget_settings", { id, patch })
    };
  }

  // ---------- error log ----------
  // The release build has no console, so every page's errors also go to deskly.log.
  function formatError(parts) {
    return parts.map(p => {
      if (p instanceof Error) return p.stack || p.name + ": " + p.message;
      if (p && typeof p === "object") { try { return JSON.stringify(p); } catch (e) { return String(p); } }
      return String(p);
    }).join(" ");
  }

  function reportErrors(win) {
    const send = (parts) => {
      // nothing to do if logging itself fails, and it must not report itself
      try { win.__TAURI__.core.invoke("log_error", { message: formatError(parts) }).catch(() => {}); } catch (e) {}
    };
    const original = win.console.error.bind(win.console);
    win.console.error = (...parts) => { original(...parts); send(parts); };
    win.addEventListener("error", e => send([e.message, "at " + e.filename + ":" + e.lineno]));
    win.addEventListener("unhandledrejection", e => send(["Unhandled rejection:", e.reason]));
  }
  if (root.__TAURI__ && root.addEventListener) reportErrors(root);

  // ---------- notifications ----------
  // Any widget can ask the Notch to show something: WidgetCommon.notify({ source, title, body }).
  // Fire and forget; nothing happens when the Notch is not open.
  function notify(n) {
    try { window.__TAURI__.event.emit("deskly-notify", n); } catch (e) { /* not running inside Deskly */ }
  }

  root.WidgetCommon = {
    notify,
    FONTS, FONT_METRICS, APPEARANCE_DEFAULTS,
    SKINS, SKIN_IDS, setAllSkin, getAllSkin, skinOf, fontOf,
    clone, clamp, num, normalizeAppearance,
    hexToRgb, readableOn, resolveTheme,
    escapeHtml, digitsHtml, timeSizeRem, screenFit,
    applyAppearance, bootstrap,
    formatError, reportErrors
  };
  if (typeof module !== "undefined") module.exports = root.WidgetCommon;
})(typeof window !== "undefined" ? window : globalThis);
