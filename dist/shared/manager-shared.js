/* Manager window logic: gallery filtering, how Customize is split into tabs,
   and the look of the widget previews. Pure functions (no DOM), tested in Node. */
(function (root) {
  "use strict";
  const C = root.WidgetCommon || (typeof require !== "undefined" ? require("./common.js") : null);

  const isActive = (states, id) => !!(states && states[id] && states[id].active);

  // filter: "all" | "active"; query matches the name or description
  function filterWidgets(list, states, filter, query) {
    const q = String(query || "").trim().toLowerCase();
    return list.filter(w => (filter !== "active" || isActive(states, w.id)) &&
      (w.name + " " + w.description).toLowerCase().includes(q));
  }

  function countLabel(list, states) {
    const on = list.filter(w => isActive(states, w.id)).length;
    return on + " of " + list.length + " widgets on your desktop";
  }

  // The shared Appearance section gets its own tab, split into two groups.
  const COLOR_KEYS = ["theme", "customBg", "accent"];

  function settingsGroups(schema) {
    const widget = [], look = [];
    for (const sec of schema) {
      if (sec.title !== "Appearance") { widget.push(sec); continue; }
      const isColor = (f) => COLOR_KEYS.includes(f.key || (f.keys || [])[0]);
      look.push({ title: "Colors", fields: sec.fields.filter(isColor) });
      look.push({ title: "Shape & type", fields: sec.fields.filter(f => !isColor(f)) });
    }
    return { widget, look };
  }

  // Appearance of a preview card. Previews are about half the size of a real
  // widget, so the corner radius is scaled down to match.
  function previewLook(S, prefersDark) {
    const t = C.resolveTheme(S, prefersDark);
    return {
      bg: t.bg, fg: t.fg, accent: t.accent, accentFg: t.accentFg,
      alpha: S.opacity / 100,
      radius: Math.round(S.radius * 0.5),
      font: C.FONTS[S.font].css,
      weight: S.fontWeight
    };
  }

  // Zoom of the large preview on the Customize screen. Follows the Size setting
  // but stays inside the preview area.
  function stageScale(S) {
    return C.clamp(1.25 * S.scale / C.APPEARANCE_DEFAULTS.scale, 0.7, 1.75);
  }

  root.ManagerShared = { isActive, filterWidgets, countLabel, settingsGroups, previewLook, stageScale };
  if (typeof module !== "undefined") module.exports = root.ManagerShared;
})(typeof window !== "undefined" ? window : globalThis);
