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
    assert.deepEqual(look.map(s => s.title), ["Colors", "Shape & type"], w.id);
    assert.ok(widget.every(s => s.title !== "Appearance"), w.id);
    assert.deepEqual(look[0].fields.map(f => f.key || f.keys[0]), ["theme", "customBg", "accent"], w.id);
  }
});

test("previewLook follows the widget's appearance", () => {
  const S = registry[0].merge({ theme: "dark", accent: "#ff0000", opacity: 50, radius: 40, font: "manrope" });
  const look = M.previewLook(S, false);
  assert.equal(look.bg, "24 24 24");
  assert.equal(look.accent, "255 0 0");
  assert.equal(look.alpha, 0.5);
  assert.equal(look.radius, 20);
  assert.match(look.font, /Manrope/);
});

test("stageScale stays inside the preview area", () => {
  assert.equal(M.stageScale({ scale: 90 }), 1.25);
  assert.equal(M.stageScale({ scale: 50 }), 0.7);
  assert.equal(M.stageScale({ scale: 200 }), 1.75);
});

test("the manager has a preview for every widget", () => {
  const html = read("index.html");
  for (const w of registry) assert.ok(html.includes(`<template id="p-${w.id}">`), `no preview for ${w.id}`);
});
