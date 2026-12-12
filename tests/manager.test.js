"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadAll, read } = require("./helpers");

const { shared, registry } = loadAll();
const M = shared.manager;
const states = { clock: { active: true }, weather: { active: false } };

test("filterWidgets: All, On desktop and search", () => {
  const ids = (filter, query) => M.filterWidgets(registry, states, filter, query).map(w => w.id);
  assert.equal(ids("all", "").length, registry.length);
  assert.deepEqual(ids("active", ""), ["clock"]);
  assert.deepEqual(ids("all", "  POMODORO "), ["pomodoro"]);
  assert.ok(ids("all", "forecast").includes("weather"), "descriptions are searched too");
  assert.deepEqual(ids("active", "forecast"), []);
  assert.deepEqual(M.filterWidgets(registry, undefined, "active", undefined), []);
});

test("countLabel counts only active widgets", () => {
  assert.equal(M.countLabel(registry, states), `1 of ${registry.length} widgets on your desktop`);
});

test("settingsGroups keeps every field, with Appearance on its own tab", () => {
  for (const w of registry) {
    const { widget, look } = M.settingsGroups(w.schema);
    const count = (list) => list.reduce((n, s) => n + s.fields.length, 0);
    assert.equal(count(widget) + count(look), count(w.schema), w.id);
    assert.deepEqual(look.map(s => s.title), ["Theme & colors", "Shape & type"], w.id);
    assert.ok(widget.every(s => s.title !== "Appearance"), w.id);
    assert.deepEqual(look[0].fields.map(f => f.key || f.keys[0]), ["skin", "theme", "customBg", "accent"], w.id);
  }
});

test("previewLook follows the widget's appearance", () => {
  const S = registry[0].merge({ theme: "dark", accent: "#ff0000", opacity: 50, radius: 40, font: "manrope" });
  const look = M.previewLook(S, false);
  assert.equal(look.bg, "24 24 24");
  assert.equal(look.accent, "255 0 0");
  assert.equal(look.alpha, 0.5);
  assert.equal(look.radius, 28);
  assert.match(look.font, /Manrope/);
});

test("filterWidgets: by group", () => {
  const ids = M.filterWidgets(registry, states, "Sport", "").map(w => w.id);
  assert.deepEqual(ids, ["f1", "football", "cricket"]);
});

test("previewZoom fits the box, honours the maximum and follows the Size setting", () => {
  const box = { width: 424, height: 224 }, node = { width: 200, height: 100 };
  assert.equal(M.previewZoom(box, node, 5), 2);
  assert.equal(M.previewZoom(box, node, 1), 1);
  assert.equal(M.previewZoom(box, node, 2, 90), 1.5);
  assert.equal(M.previewZoom(box, node, 2, 45), 0.75);
  assert.equal(M.previewZoom(box, node, 2, 200), 2, "never overflows the box");
  assert.equal(M.previewZoom({ width: 0, height: 0 }, node, 2), 0.2);
  assert.equal(M.previewZoom(box, { width: 0, height: 0 }, 2), 1);
});

test("compactLayout covers the clock's minimal layout", () => {
  assert.ok(M.compactLayout({ layout: "compact" }) && M.compactLayout({ layout: "minimal" }));
  assert.ok(!M.compactLayout({ layout: "full" }));
});

test("themeId: v3 Desktop is the default and unknown names fall back to it", () => {
  assert.equal(M.THEMES[0], "desktop");
  assert.equal(M.themeId(null), "desktop");
  assert.equal(M.themeId("gone"), "desktop");
  assert.equal(M.themeId("poster"), "poster");
});

test("every widget has manager metadata and every theme has its files", () => {
  for (const w of registry) assert.ok(M.META[w.id], `add ${w.id} to META in manager-shared.js`);
  const html = read("index.html");
  for (const t of M.THEMES) {
    assert.ok(html.includes(`manager/themes/${t}.js`), `index.html must load ${t}.js`);
    assert.ok(html.includes(`manager/themes/${t}.css`), `index.html must load ${t}.css`);
  }
});

test("screenMap keeps the screen's shape and converts both ways", () => {
  const area = { x: 1920, y: 0, width: 1920, height: 1040 };
  const map = M.screenMap(area, 960, 600);
  assert.equal(map.k, 0.5);
  assert.deepEqual(map.toCanvas(1920, 0), { x: 0, y: 40 });
  assert.deepEqual(map.toScreen(480, 300), { x: 2880, y: 520 });
});

test("onScreen goes by the middle of the window", () => {
  const area = { x: 0, y: 0, width: 1000, height: 800 };
  assert.ok(M.onScreen(area, { x: -40, y: 10, width: 200, height: 100 }));
  assert.ok(!M.onScreen(area, { x: 1000, y: 10, width: 200, height: 100 }));
});

test("the manager has a preview for every widget", () => {
  const html = read("index.html");
  for (const w of registry) assert.ok(html.includes(`<template id="p-${w.id}">`), `no preview for ${w.id}`);
});
