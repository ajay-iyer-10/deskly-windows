/* Example widget logic: settings and pure helpers.
   Pure functions (no DOM), tested in Node. */
(function (root) {
  "use strict";
  const C = root.WidgetCommon || (typeof require !== "undefined" ? require("./common.js") : null);

  const LAYOUT_WIDTH_REM = { compact: 16, standard: 20 };

  const DEFAULTS = Object.assign({}, C.APPEARANCE_DEFAULTS, {
    layout: "standard",       // compact | standard
    showLabel: true,
    count: 3                  // 1-10
  });

  function merge(saved) {
    const S = Object.assign(C.clone(DEFAULTS), saved && typeof saved === "object" ? saved : {});
    C.normalizeAppearance(S);
    if (!LAYOUT_WIDTH_REM[S.layout]) S.layout = DEFAULTS.layout;
    S.showLabel = !!S.showLabel;
    S.count = C.clamp(Math.round(C.num(Number(S.count), 3)), 1, 10);
    return S;
  }

  // Everything except saved runtime/cache data: tells "settings changed" from "state was saved".
  function settingsKey(S) {
    const copy = Object.assign({}, S);
    delete copy.runtime;
    return JSON.stringify(copy);
  }

  function timeSizeRem(S) {
    return C.timeSizeRem(S, LAYOUT_WIDTH_REM[S.layout], 4, 1, 0);
  }

  root.ExampleShared = { LAYOUT_WIDTH_REM, DEFAULTS, merge, settingsKey, timeSizeRem };
  if (typeof module !== "undefined") module.exports = root.ExampleShared;
})(typeof window !== "undefined" ? window : globalThis);
