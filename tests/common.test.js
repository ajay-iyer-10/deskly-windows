"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers");

const C = load("common.js");

test("normalizeAppearance clamps and repairs every field", () => {
  const S = C.normalizeAppearance({ font: "comic", fontWeight: 600, theme: "neon", scale: 999, opacity: 1, radius: -3 });
  assert.equal(S.font, C.APPEARANCE_DEFAULTS.font);
  assert.equal(S.fontWeight, 700);
  assert.equal(S.theme, "light");
  assert.equal(S.scale, 200);
  assert.equal(S.opacity, 20);
  assert.equal(S.radius, 0);
  assert.equal(C.normalizeAppearance({ scale: NaN }).scale, 90);
});

test("resolveTheme: auto follows the OS, custom uses its colors", () => {
  assert.equal(C.resolveTheme({ theme: "auto", accent: "auto" }, true).bg, "24 24 24");
  assert.equal(C.resolveTheme({ theme: "auto", accent: "auto" }, false).bg, "238 238 238");
  const t = C.resolveTheme({ theme: "custom", customBg: "#000000", customText: "#ffffff", accent: "auto" }, false);
  assert.equal(t.bg, "0 0 0");
  assert.equal(t.fg, "255 255 255");
  assert.equal(t.accent, t.fg, "auto accent = text color");
  assert.equal(t.accentFg, t.bg);
});

test("resolveTheme: an explicit accent gets readable text on top", () => {
  assert.equal(C.resolveTheme({ theme: "light", accent: "#ffff00" }).accentFg, "17 17 17");
  assert.equal(C.resolveTheme({ theme: "light", accent: "#000080" }).accentFg, "255 255 255");
});

test("hexToRgb falls back to near-black on bad input", () => {
  assert.deepEqual(C.hexToRgb("#ff8000"), [255, 128, 0]);
  assert.deepEqual(C.hexToRgb("ff8000"), [255, 128, 0]);
  assert.deepEqual(C.hexToRgb("red"), [17, 17, 17]);
  assert.deepEqual(C.hexToRgb(null), [17, 17, 17]);
});

test("escapeHtml escapes everything that could break markup", () => {
  assert.equal(C.escapeHtml(`<a href="x">'&'</a>`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
});

test("digitsHtml wraps digits and colons in fixed-width cells", () => {
  assert.equal(C.digitsHtml("1:2"), '<span class="d">1</span><span class="c">:</span><span class="d">2</span>');
});

test("timeSizeRem fits the card and never exceeds 9rem", () => {
  const S = C.normalizeAppearance({});
  const big = C.timeSizeRem(S, 20, 4, 1);
  const small = C.timeSizeRem(S, 20, 6, 2);
  assert.ok(small < big);
  assert.ok(C.timeSizeRem(S, 500, 1, 0) <= 9);
});

test("widget themes: a widget follows the theme for all unless it picks its own", () => {
  const follows = C.normalizeAppearance({}), own = C.normalizeAppearance({ skin: "deck" });
  C.setAllSkin("poster");
  assert.equal(C.skinOf(follows), "poster");
  assert.equal(C.skinOf(own), "deck");
  assert.equal(C.setAllSkin("gone"), "classic", "unknown themes fall back to Classic");
  assert.equal(C.setAllSkin(null), "classic");
  assert.equal(C.normalizeAppearance({ skin: "neon" }).skin, "all");
});

test("widget themes: each supplies its font and colours, and the user's choices win", () => {
  assert.equal(C.fontOf(C.normalizeAppearance({ skin: "desktop" })), "manrope");
  assert.equal(C.fontOf(C.normalizeAppearance({ skin: "desktop", font: "system" })), "system");
  const deck = { skin: "deck", theme: "light", accent: "auto" };
  assert.equal(C.resolveTheme(deck, false).accent, "255 90 31");
  assert.equal(C.resolveTheme(Object.assign({}, deck, { accent: "#0000ff" }), false).accent, "0 0 255");
  const custom = { skin: "deck", theme: "custom", accent: "auto", customBg: "#000000", customText: "#ffffff" };
  assert.deepEqual(C.resolveTheme(custom, false), { bg: "0 0 0", fg: "255 255 255", accent: "255 255 255", accentFg: "0 0 0" });
});

test("widget themes: every theme has both palettes and a measured font", () => {
  for (const id of C.SKIN_IDS) {
    const t = C.SKINS[id];
    assert.ok(t.label && t.blurb && t.radiusK > 0, id);
    assert.ok(C.FONTS[t.font] && C.FONT_METRICS[t.font], id);
    assert.ok(t.light.length >= 2 && t.dark.length >= 2, id);
  }
});

test("screenFit shrinks a widget taller than the screen, and grows it back", () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
  near(C.screenFit(500, 720, 1), 1);             // already fits
  near(C.screenFit(1000, 700, 1), 0.7);          // too tall
  near(C.screenFit(700, 700, 0.7), 0.7);         // fits exactly: leave it
  near(C.screenFit(680, 700, 0.7), 0.7);         // a small gain is ignored
  near(C.screenFit(350, 700, 0.7), 1);           // content got shorter: full size again
  near(C.screenFit(500, 700, 0.5), 0.7);         // partly back
  near(C.screenFit(10000, 700, 1), 0.4);         // never unreadably small
  near(C.screenFit(0, 700, 0.8), 0.8);           // nothing measured yet
  near(C.screenFit(900, 0, 1), 1);               // screen size unknown
});
