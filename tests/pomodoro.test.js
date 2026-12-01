"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { load, at } = require("./helpers");

load("common.js");
const P = load("pomodoro-shared.js");

const MIN = 60000;
const NOW = at(2026, 3, 10, 9, 0);
const S = P.merge({});

test("merge clamps timer lengths and coerces toggles", () => {
  const s = P.merge({ focusMin: 500, shortMin: 0, longMin: "x", sessionsBeforeLong: 1, sound: 0, layout: "tiny" });
  assert.equal(s.focusMin, 90);
  assert.equal(s.shortMin, 1);
  assert.equal(s.longMin, 15);
  assert.equal(s.sessionsBeforeLong, 2);
  assert.equal(s.sound, false);
  assert.equal(s.layout, "standard");
});

test("settingsKey ignores the saved timer", () => {
  assert.equal(P.settingsKey(Object.assign({}, S, { runtime: { mode: "short" } })), P.settingsKey(S));
});

test("start, run and pause keep the remaining time", () => {
  let rt = P.freshRuntime(S, "focus", NOW);
  assert.equal(rt.remainingMs, 25 * MIN);
  rt = P.start(S, rt, NOW);
  assert.equal(P.remaining(rt, NOW + 10 * MIN), 15 * MIN);
  rt = P.pause(rt, NOW + 10 * MIN);
  assert.equal(rt.running, false);
  assert.equal(P.remaining(rt, NOW + 60 * MIN), 15 * MIN, "paused time doesn't move");
  assert.equal(P.remaining(P.start(S, rt, NOW + 60 * MIN), NOW + 60 * MIN), 15 * MIN);
});

test("reset goes back to the full length of the current mode", () => {
  const rt = P.reset(S, P.pause(P.start(S, P.freshRuntime(S, "short", NOW), NOW), NOW + MIN));
  assert.equal(rt.remainingMs, 5 * MIN);
  assert.equal(rt.fresh, true);
});

test("focus -> short until the long break, then back to focus with the cycle reset", () => {
  let rt = P.freshRuntime(S, "focus", NOW);
  const seen = [];
  for (let i = 0; i < S.sessionsBeforeLong; i++) {
    const r = P.finish(S, rt, NOW);           // focus done
    seen.push(r.to);
    rt = r.to === "short" ? P.finish(S, r.rt, NOW).rt : r.rt;
  }
  assert.deepEqual(seen, ["short", "short", "short", "long"]);
  assert.equal(rt.mode, "long");
  assert.equal(rt.todayCount, 4);
  const back = P.finish(S, rt, NOW);
  assert.equal(back.to, "focus");
  assert.equal(back.rt.cycle, 0);
});

test("a skipped focus session doesn't count", () => {
  const r = P.skip(S, P.freshRuntime(S, "focus", NOW), NOW);
  assert.equal(r.to, "short");
  assert.equal(r.rt.cycle, 0);
  assert.equal(r.rt.todayCount, 0);
});

test("auto-start options start the next session", () => {
  const auto = P.merge({ autoStartBreaks: true });
  assert.equal(P.finish(auto, P.freshRuntime(auto, "focus", NOW), NOW).rt.running, true);
  assert.equal(P.finish(auto, P.freshRuntime(auto, "short", NOW), NOW).rt.running, false, "focus needs autoStartFocus");
});

test("normalizeRuntime: garbage gives a fresh focus timer", () => {
  for (const g of [null, "x", { mode: "nap" }]) {
    const rt = P.normalizeRuntime(S, g, NOW);
    assert.equal(rt.mode, "focus");
    assert.equal(rt.running, false);
  }
});

test("normalizeRuntime: a timer that ran out while closed settles quietly", () => {
  const auto = P.merge({ autoStartBreaks: true });
  const saved = Object.assign(P.start(auto, P.freshRuntime(auto, "focus", NOW), NOW), { todayCount: 2 });
  const rt = P.normalizeRuntime(auto, saved, NOW + 30 * MIN);
  assert.equal(rt.mode, "short");
  assert.equal(rt.running, false, "never auto-starts on restore");
  assert.equal(rt.todayCount, 3);
});

test("normalizeRuntime: a still-running timer keeps its end time", () => {
  const saved = P.start(S, P.freshRuntime(S, "focus", NOW), NOW);
  const rt = P.normalizeRuntime(S, saved, NOW + 5 * MIN);
  assert.equal(rt.running, true);
  assert.equal(P.remaining(rt, NOW + 5 * MIN), 20 * MIN);
});

test("today's count resets on a new day", () => {
  const saved = Object.assign(P.freshRuntime(S, "focus", NOW), { todayCount: 6 });
  assert.equal(P.normalizeRuntime(S, saved, at(2026, 3, 11, 8, 0)).todayCount, 0);
  assert.equal(P.normalizeRuntime(S, saved, NOW + MIN).todayCount, 6);
});

test("formatMMSS rounds up and never goes negative", () => {
  assert.equal(P.formatMMSS(25 * MIN), "25:00");
  assert.equal(P.formatMMSS(25 * MIN - 1), "25:00");
  assert.equal(P.formatMMSS(1), "00:01");
  assert.equal(P.formatMMSS(-500), "00:00");
  assert.equal(P.formatMMSS(90 * MIN), "90:00");
});
