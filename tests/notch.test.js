"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers");

load("common.js");
const N = load("notch-shared.js");
const S = N.merge({});

test("merge clamps and repairs settings", () => {
  assert.equal(N.merge({ layout: "huge" }).layout, "standard");
  assert.equal(N.merge({ popSeconds: 99 }).popSeconds, 10);
  assert.equal(N.merge({ popSeconds: 0 }).popSeconds, 1);
  assert.equal(N.merge({ lowBattery: 1 }).lowBattery, 5);
  assert.equal(N.merge({ lowBattery: "x" }).lowBattery, 20);
  assert.equal(N.merge({ showMusic: 0 }).showMusic, false);
  for (const g of [undefined, null, 42, "x", []]) assert.equal(N.merge(g).layout, "standard");
});

test("defaults suit a black notch", () => {
  assert.equal(S.theme, "dark");
  assert.equal(S.opacity, 100);
});

test("computeMode: hover beats everything, then notification, volume, track change", () => {
  const now = 1000, on = now + 500;
  const base = { now, hover: false, volumeUntil: 0, noteUntil: 0, peekUntil: 0 };
  assert.equal(N.computeMode(base, S), "idle");
  assert.equal(N.computeMode({ ...base, peekUntil: on }, S), "peek");
  assert.equal(N.computeMode({ ...base, peekUntil: on, volumeUntil: on }, S), "volume");
  assert.equal(N.computeMode({ ...base, peekUntil: on, volumeUntil: on, noteUntil: on }, S), "notification");
  assert.equal(N.computeMode({ ...base, noteUntil: on, hover: true }, S), "expanded");
  assert.equal(N.computeMode({ ...base, noteUntil: now }, S), "idle", "expired pop-ups are over");
});

test("computeMode ignores modules that are switched off", () => {
  const ctx = { now: 0, hover: false, volumeUntil: 9, noteUntil: 9, peekUntil: 9 };
  assert.equal(N.computeMode(ctx, { ...S, showNotifications: false }), "volume");
  assert.equal(N.computeMode(ctx, { ...S, showNotifications: false, showVolume: false }), "peek");
  assert.equal(N.computeMode(ctx, { ...S, showNotifications: false, showVolume: false, showMusic: false }), "idle");
});

test("normalizeMedia validates what Rust sends", () => {
  assert.equal(N.normalizeMedia(null), null);
  assert.equal(N.normalizeMedia("x"), null);
  assert.equal(N.normalizeMedia({ title: "", artist: "" }), null);
  const m = N.normalizeMedia({ title: "Song", artist: "Band", status: "playing", position_ms: 5000, duration_ms: 20000,
    artwork_key: "k", artwork: "data:image/png;base64,AA==" });
  assert.equal(m.title, "Song");
  assert.equal(m.status, "playing");
  assert.equal(m.artwork, "data:image/png;base64,AA==");
  assert.equal(N.normalizeMedia({ title: "T", status: "bogus" }).status, "stopped");
  assert.equal(N.normalizeMedia({ title: "T", artwork: "https://evil.example/x.png" }).artwork, null);
  assert.equal(N.normalizeMedia({ title: "T", artwork: "javascript:alert(1)" }).artwork, null);
  assert.equal(N.normalizeMedia({ artist: "Only artist" }).title, "Unknown title");
  assert.equal(N.normalizeMedia({ title: "x".repeat(500) }).title.length, 200);
  assert.equal(N.normalizeMedia({ title: "T", position_ms: -5, duration_ms: "nope" }).positionMs, 0);
});

test("mediaProgress extrapolates only while playing", () => {
  const playing = { status: "playing", positionMs: 10000, durationMs: 100000 };
  assert.equal(N.mediaProgress(playing, 0, 0), 0.1);
  assert.equal(N.mediaProgress(playing, 0, 10000), 0.2);
  assert.equal(N.mediaProgress({ ...playing, status: "paused" }, 0, 10000), 0.1);
  assert.equal(N.mediaProgress(playing, 0, 1e9), 1, "never past the end");
  assert.equal(N.mediaProgress({ ...playing, durationMs: 0 }, 0, 5), 0, "live streams have no length");
  assert.equal(N.mediaProgress(null, 0, 0), 0);
});

test("formatClock", () => {
  assert.equal(N.formatClock(0), "0:00");
  assert.equal(N.formatClock(65000), "1:05");
  assert.equal(N.formatClock(3725000), "1:02:05");
  assert.equal(N.formatClock(-4), "0:00");
  assert.equal(N.formatClock("x"), "0:00");
});

test("trackChanged: a new song pops the notch, pause/resume does not", () => {
  const a = { title: "A", artist: "X", status: "playing" };
  assert.equal(N.trackChanged(null, a), true);
  assert.equal(N.trackChanged(null, { ...a, status: "paused" }), false, "opening on a paused player is quiet");
  assert.equal(N.trackChanged(a, { ...a, status: "paused" }), false);
  assert.equal(N.trackChanged(a, { ...a, title: "B" }), true);
  assert.equal(N.trackChanged(a, null), false);
});

test("barHeights stays in range and is still when paused", () => {
  for (const t of [0, 123, 99999]) for (const h of N.barHeights(4, t, true)) assert.ok(h >= 0.3 && h <= 1);
  assert.deepEqual(N.barHeights(3, 500, false), [0.25, 0.25, 0.25]);
  assert.equal(N.barHeights(99, 0, true).length, 12);
  assert.equal(N.barHeights("x", 0, true).length, 4);
});

test("batteryInfo", () => {
  assert.equal(N.batteryInfo(null, S), null);
  assert.equal(N.batteryInfo({ level: "x" }, S), null);
  const b = N.batteryInfo({ level: 0.154, charging: false, dischargingTime: 4500 }, S);
  assert.equal(b.pct, 15);
  assert.equal(b.low, true);
  assert.equal(b.remaining, "1 h 15 min");
  const c = N.batteryInfo({ level: 0.1, charging: true, chargingTime: 600 }, S);
  assert.equal(c.low, false, "charging is never low");
  assert.equal(c.remaining, "10 min");
  assert.equal(N.batteryInfo({ level: 1, charging: false, dischargingTime: Infinity }, S).remaining, "");
  assert.equal(N.batteryInfo({ level: 7, charging: false }, S).pct, 100);
});

test("volume helpers", () => {
  assert.equal(N.volumeIcon(50, true), "mute");
  assert.equal(N.volumeIcon(0, false), "mute");
  assert.equal(N.volumeIcon(20, false), "low");
  assert.equal(N.volumeIcon(50, false), "mid");
  assert.equal(N.volumeIcon(90, false), "high");
  assert.equal(N.volumeChanged(null, { level: 5, muted: false }), false, "first reading is only a baseline");
  assert.equal(N.volumeChanged({ level: 5, muted: false }, { level: 5, muted: false }), false);
  assert.equal(N.volumeChanged({ level: 5, muted: false }, { level: 6, muted: false }), true);
  assert.equal(N.volumeChanged({ level: 5, muted: false }, { level: 5, muted: true }), true);
});

test("notifications are cleaned, de-duplicated and capped", () => {
  assert.equal(N.cleanNote(null, 0), null);
  assert.equal(N.cleanNote({ title: "   " }, 0), null);
  assert.equal(N.cleanNote({ body: "no title" }, 0), null);
  const n = N.cleanNote({ source: "Pomodoro", title: "Break time", body: "x".repeat(300) }, 5);
  assert.equal(n.body.length, 140);
  assert.equal(n.source, "Pomodoro");

  let q = N.pushNote([], { source: "A", title: "Hi" }, 1000);
  assert.equal(q.length, 1);
  assert.equal(N.pushNote(q, { source: "A", title: "Hi" }, 3000).length, 1, "same note within 5 s is a duplicate");
  assert.equal(N.pushNote(q, { source: "A", title: "Hi" }, 7000).length, 2, "later it is a new one");
  assert.equal(N.pushNote(q, { title: 5 }, 9000), q, "garbage leaves the queue alone");

  q = [];
  for (let i = 0; i < 25; i++) q = N.pushNote(q, { title: "n" + i }, i * 10000);
  assert.equal(q.length, 10);
  assert.equal(q[9].title, "n24");
  assert.deepEqual(N.shiftNote(["a", "b"]), ["b"]);
  assert.deepEqual(N.shiftNote([]), []);
});

test("hides after the chosen idle time, unless switched off", () => {
  const S = N.merge({});
  assert.equal(S.hideSeconds, 10);
  assert.equal(N.shouldTuck(1000, 10999, S), false);
  assert.equal(N.shouldTuck(1000, 11000, S), true);
  assert.equal(N.shouldTuck(1000, 99000, N.merge({ autoHide: false })), false);
  assert.equal(N.merge({ hideSeconds: 1 }).hideSeconds, 3);
});
