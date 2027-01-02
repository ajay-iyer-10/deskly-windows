"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers");

load("common.js");
const X = load("stopwatch-shared.js");
const T = 1_000_000_000;
const MIN = 60000;

test("merge repairs garbage", () => {
  for (const bad of [undefined, null, "x", 5]) assert.equal(X.merge(bad).layout, "standard");
  const S = X.merge({ layout: "huge", presets: 7, sound: 0 });
  assert.equal(S.layout, "standard");
  assert.equal(S.presets, X.DEFAULTS.presets);
  assert.equal(S.sound, false);
  assert.equal(X.merge({ presets: "9".repeat(200) }).presets.length, 60);
});

test("merge keeps the preset text as typed", () => {
  assert.equal(X.merge({ presets: "2, " }).presets, "2, ");
});

test("saved state doesn't count as a settings change", () => {
  assert.equal(X.settingsKey(X.merge({ runtime: { tab: "timer" } })), X.settingsKey(X.merge({})));
});

test("presets drop junk and repeats, cap at six and fall back when empty", () => {
  assert.deepEqual(X.presetList({ presets: "2, 2 0 abc 1.5 -3 1000 90" }), [2, 90]);
  assert.deepEqual(X.presetList({ presets: "1,2,3,4,5,6,7" }), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(X.presetList({ presets: "" }), [1, 3, 5, 10, 25]);
});

test("the stopwatch keeps its time across pause and resume", () => {
  let sw = X.swStart(X.freshStopwatch(), T);
  sw = X.swPause(sw, T + 5000);
  assert.equal(X.elapsed(sw, T + 60000), 5000);
  sw = X.swStart(sw, T + 60000);
  assert.equal(X.elapsed(sw, T + 62000), 7000);
});

test("a clock set backwards never takes time off the stopwatch", () => {
  const sw = { running: true, since: T, base: 3000, laps: [] };
  assert.equal(X.elapsed(sw, T - 10000), 3000);
});

test("laps list newest first with splits, fastest and slowest marked", () => {
  let sw = X.swStart(X.freshStopwatch(), T);
  for (const at of [3000, 5000, 9000]) sw = X.swLap(sw, T + at);
  assert.deepEqual(X.lapRows(sw).map(r => [r.n, r.split, r.total, r.mark]),
    [[3, 4000, 9000, "worst"], [2, 2000, 5000, "best"], [1, 3000, 3000, ""]]);
});

test("a single lap isn't marked", () => {
  const sw = X.swLap(X.swStart(X.freshStopwatch(), T), T + 1000);
  assert.equal(X.lapRows(sw)[0].mark, "");
});

test("no laps while paused, and no more than the limit", () => {
  assert.equal(X.swLap(X.freshStopwatch(), T).laps.length, 0);
  let sw = X.swStart(X.freshStopwatch(), T);
  for (let i = 1; i <= X.MAX_LAPS + 5; i++) sw = X.swLap(sw, T + i);
  assert.equal(sw.laps.length, X.MAX_LAPS);
});

test("the timer starts, pauses, resumes and resets", () => {
  let tm = X.tmStart(X.tmSet(5 * MIN), T);
  tm = X.tmPause(tm, T + MIN);
  assert.equal(tm.left, 4 * MIN);
  assert.equal(X.untouched(tm), false);
  tm = X.tmStart(tm, T + 10 * MIN);
  assert.equal(X.remaining(tm, T + 11 * MIN), 3 * MIN);
  assert.equal(X.untouched(X.tmReset(tm)), true);
});

test("the timer is over exactly at zero and goes back to its length", () => {
  const tm = X.tmStart(X.tmSet(MIN), T);
  assert.equal(X.isOver(tm, T + MIN - 1), false);
  assert.equal(X.isOver(tm, T + MIN), true);
  const done = X.tmFinish(tm);
  assert.deepEqual([done.running, done.left, done.done], [false, MIN, true]);
});

test("adding minutes to an untouched timer changes its length", () => {
  const tm = X.tmAdjust(X.tmSet(5 * MIN), 5 * MIN, T);
  assert.deepEqual([tm.left, tm.total, X.untouched(tm)], [10 * MIN, 10 * MIN, true]);
});

test("adding minutes to a running timer moves its end", () => {
  const tm = X.tmAdjust(X.tmStart(X.tmSet(5 * MIN), T), MIN, T + 2 * MIN);
  assert.equal(X.remaining(tm, T + 2 * MIN), 4 * MIN);
  assert.equal(tm.total, 6 * MIN);
});

test("a minute can't be taken off the last minute", () => {
  const tm = X.tmSet(MIN);
  assert.equal(X.tmAdjust(tm, -MIN, T), tm);
  assert.equal(X.tmAdjust(X.tmSet(90000), -MIN, T).left, MIN);
});

test("a running stopwatch and timer survive a restart", () => {
  const saved = { tab: "timer", sw: { running: true, since: T, base: 1000, laps: [500, 900] },
    tm: { running: true, endsAt: T + 5 * MIN, left: 5 * MIN, total: 5 * MIN } };
  const rt = X.normalizeRuntime(saved, T + MIN);
  assert.equal(rt.tab, "timer");
  assert.equal(X.elapsed(rt.sw, T + MIN), MIN + 1000);
  assert.deepEqual(rt.sw.laps, [500, 900]);
  assert.equal(X.remaining(rt.tm, T + MIN), 4 * MIN);
});

test("a timer that ran out while closed resets quietly", () => {
  const rt = X.normalizeRuntime({ tm: { running: true, endsAt: T, left: MIN, total: MIN } }, T + 1);
  assert.deepEqual([rt.tm.running, rt.tm.left, rt.tm.done], [false, MIN, false]);
});

test("broken saved state is repaired", () => {
  for (const bad of [null, "x", {}, { sw: 3, tm: "y" }]) assert.deepEqual(X.normalizeRuntime(bad, T), X.freshRuntime());
  const rt = X.normalizeRuntime({ sw: { running: true, laps: [5, 3, "a", 9] }, tm: { total: -4, left: 1e12 } }, T);
  assert.equal(rt.sw.running, false);
  assert.deepEqual(rt.sw.laps, [5, 9]);
  assert.deepEqual([rt.tm.total, rt.tm.left], [1000, 1000]);
});

test("the stopwatch counts whole seconds and the timer rounds up", () => {
  assert.equal(X.formatElapsed(59999), "00:59");
  assert.equal(X.formatLap(61234), "01:01.23");
  assert.equal(X.formatRemaining(59001), "01:00");
  assert.equal(X.formatRemaining(0), "00:00");
  assert.equal(X.formatElapsed(3661000), "1:01:01");
});

test("preset labels", () => {
  assert.equal(X.presetLabel(25), "25 min");
  assert.equal(X.presetLabel(120), "2 h");
  assert.equal(X.presetLabel(90), "90 min");
});

test("the readout shrinks to make room for hours and hundredths", () => {
  const S = X.merge({});
  assert.ok(X.timeSizeRem(S, "1:00:00", false) < X.timeSizeRem(S, "05:00", false));
  assert.ok(X.timeSizeRem(S, "05:00", true) < X.timeSizeRem(S, "05:00", false));
});
