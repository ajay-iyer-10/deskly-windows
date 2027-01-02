/* Manager window logic: filtering, how Customize is split into tabs, the look and
   size of the widget previews, the manager's themes and the miniature desktop.
   Pure functions (no DOM), tested in Node. */
(function (root) {
  "use strict";
  const C = root.WidgetCommon || (typeof require !== "undefined" ? require("./common.js") : null);

  const isActive = (states, id) => !!(states && states[id] && states[id].active);

  // filter: "all" | "active" | a group ("Time", "Focus", "Info", "Sport");
  // the query matches the name, description or group
  function filterWidgets(list, states, filter, query) {
    const q = String(query || "").trim().toLowerCase();
    const inFilter = (w) => filter === "all" || (filter === "active" ? isActive(states, w.id) : meta(w.id).group === filter);
    return list.filter(w => inFilter(w) && (w.name + " " + w.description + " " + meta(w.id).group).toLowerCase().includes(q));
  }

  function countLabel(list, states) {
    const on = list.filter(w => isActive(states, w.id)).length;
    return on + " of " + list.length + " widgets on your desktop";
  }

  // The shared Appearance section gets its own tab, split into two groups.
  const COLOR_KEYS = ["skin", "theme", "customBg", "accent"];

  function settingsGroups(schema) {
    const widget = [], look = [];
    for (const sec of schema) {
      if (sec.title !== "Appearance") { widget.push(sec); continue; }
      const isColor = (f) => COLOR_KEYS.includes(f.key || (f.keys || [])[0]);
      look.push({ title: "Theme & colors", fields: sec.fields.filter(isColor) });
      look.push({ title: "Shape & type", fields: sec.fields.filter(f => !isColor(f)) });
    }
    return { widget, look };
  }

  // Appearance of a preview. Previews are drawn about 70% of a real widget's
  // size, so the corner radius is scaled to match.
  function previewLook(S, prefersDark) {
    const t = C.resolveTheme(S, prefersDark);
    return {
      bg: t.bg, fg: t.fg, accent: t.accent, accentFg: t.accentFg,
      alpha: S.opacity / 100,
      radius: Math.round(S.radius * C.SKINS[C.skinOf(S)].radiusK * 0.7),
      font: C.FONTS[C.fontOf(S)].css,
      skin: C.skinOf(S),
      weight: S.fontWeight
    };
  }

  const compactLayout = (S) => S.layout === "compact" || S.layout === "minimal";

  // Zoom that fits a preview of `node` size inside `box`, no larger than `max`.
  // With `scale` (the widget's Size setting) the large preview grows and shrinks with it.
  function previewZoom(box, node, max, scale) {
    if (!node.width || !node.height) return 1;
    const fit = Math.min((box.width - 24) / node.width, (box.height - 24) / node.height);
    const wanted = scale ? max * 0.75 * scale / C.APPEARANCE_DEFAULTS.scale : max;
    return Math.max(0.2, Math.min(fit, wanted));
  }

  // ---------- the manager's own looks ----------
  const THEMES = ["desktop", "showroom", "deck", "command", "cinema", "poster", "vice"];
  const themeId = (saved) => THEMES.includes(saved) ? saved : THEMES[0];

  // How the manager presents each widget. A widget without an entry still works.
  const META = {
    "clock":        { group: "Time",  hue: 28,  color: "#ff9f68" },
    "pomodoro":     { group: "Focus", hue: 8,   color: "#ff6b6b" },
    "stopwatch":    { group: "Focus", hue: 325, color: "#ff8fd0" },
    "countdown":    { group: "Time",  hue: 185, color: "#6fe0e6" },
    "system":       { group: "Info",  hue: 205, color: "#6ec6ff" },
    "weather":      { group: "Info",  hue: 214, color: "#8fb3ff" },
    "calendar":     { group: "Focus", hue: 150, color: "#58d6a4" },
    "sticky-notes": { group: "Focus", hue: 46,  color: "#ffa9c6" },
    "todo":         { group: "Focus", hue: 265, color: "#c3a6ff" },
    "habits":       { group: "Focus", hue: 285, color: "#e0a3f5" },
    "f1":           { group: "Sport", hue: 355, color: "#ff7a59" },
    "football":     { group: "Sport", hue: 128, color: "#7ee081" },
    "cricket":      { group: "Sport", hue: 88,  color: "#d5e857" },
    "notch":        { group: "Info",  hue: 232, color: "#9aa5ff" }
  };
  const meta = (id) => META[id] || { group: "Info", hue: 220, color: "#b9c0cc" };

  // ---------- the miniature desktop ----------
  // `area` is the screen's work area in physical px; the canvas keeps its shape.
  function screenMap(area, width, height) {
    const k = Math.min(width / area.width, height / area.height);
    const ox = (width - area.width * k) / 2, oy = (height - area.height * k) / 2;
    return {
      k, ox, oy,
      toCanvas: (x, y) => ({ x: ox + (x - area.x) * k, y: oy + (y - area.y) * k }),
      toScreen: (x, y) => ({ x: Math.round(area.x + (x - ox) / k), y: Math.round(area.y + (y - oy) / k) })
    };
  }

  // is the middle of this window on the screen the miniature shows?
  function onScreen(area, win) {
    const x = win.x + win.width / 2, y = win.y + win.height / 2;
    return x >= area.x && x < area.x + area.width && y >= area.y && y < area.y + area.height;
  }

  root.ManagerShared = {
    isActive, filterWidgets, countLabel, settingsGroups, previewLook, previewZoom, compactLayout,
    THEMES, themeId, META, meta, screenMap, onScreen
  };
  if (typeof module !== "undefined") module.exports = root.ManagerShared;
})(typeof window !== "undefined" ? window : globalThis);
