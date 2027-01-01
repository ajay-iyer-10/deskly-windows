"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { load, at } = require("./helpers");

load("common.js");
const D = load("countdown-shared.js");

const S = (extra) => D.merge(Object.assign({ target: "2027-03-12T18:00" }, extra));
const numbers = (v) => v.parts.map(p => p.n);

test("merge repairs bad values", () => {
  const m = D.merge({ layout: "huge", label: 5, target: "soon", units: "weeks", notified: {} });
  assert.equal(m.layout, "standard");
  assert.equal(m.label, "");
  assert.equal(m.target, "");
  assert.equal(m.units, "dhm");
  assert.equal(m.notified, "");
  assert.equal(D.merge({ label: "x".repeat(200) }).label.length, D.MAX_LABEL);
  assert.equal(D.merge({ label: "Trip " }).label, "Trip ", "a space being typed survives");
});

test("parseTarget only accepts real local dates", () => {
  assert.equal(D.parseTarget("2027-03-12T18:00"), at(2027, 3, 12, 18, 0));
  assert.equal(D.parseTarget("2028-02-29T00:00"), at(2028, 2, 29, 0, 0));
  for (const bad of ["", "2027-02-29T10:00", "2027-04-31T10:00", "2027-13-01T10:00", "2027-03-12T24:00", "0002-03-12T10:00", "2027-03-12"]) {
    assert.equal(D.parseTarget(bad), null, bad);
  }
});

test("counts days, hours and minutes, rounding a part minute up", () => {
  const v = D.view(S(), at(2027, 3, 10, 16, 30));
  assert.equal(v.state, "counting");
  assert.deepEqual(numbers(v), [2, 1, 30]);
  assert.deepEqual(v.parts.map(p => p.label), ["Days", "Hour", "Min"]);
  assert.deepEqual(numbers(D.view(S(), at(2027, 3, 12, 18, 0) - 1000)), [0, 0, 1]);
});

test("seconds can be shown", () => {
  assert.deepEqual(numbers(D.view(S({ units: "dhms" }), at(2027, 3, 12, 17, 58) - 5000)), [0, 0, 2, 5]);
});

test("days only counts calendar days and says Today on the day", () => {
  const days = S({ units: "days" });
  assert.deepEqual(numbers(D.view(days, at(2027, 3, 11, 23, 59))), [1]);
  assert.deepEqual(numbers(D.view(days, at(2027, 1, 1, 9, 0))), [70]);
  assert.equal(D.view(days, at(2027, 3, 12, 0, 0)).state, "today");
});

test("done from the target time on, unset without a date", () => {
  assert.equal(D.view(S(), at(2027, 3, 12, 18, 0)).state, "done");
  assert.equal(D.view(D.merge({}), at(2027, 1, 1, 0, 0)).state, "unset");
});

test("the target reads as a date and time", () => {
  assert.equal(D.targetText(S()), "Fri, 12 Mar 2027 · 18:00");
  assert.equal(D.targetText(S({ hour12: true })), "Fri, 12 Mar 2027 · 6:00 PM");
});

test("announces once, and not for a countdown that ended long ago", () => {
  const end = at(2027, 3, 12, 18, 0);
  assert.equal(D.shouldNotify(S(), end - 1), false);
  assert.equal(D.shouldNotify(S(), end), true);
  assert.equal(D.shouldNotify(S({ notified: "2027-03-12T18:00" }), end), false);
  assert.equal(D.shouldNotify(S({ alert: false }), end), false);
  assert.equal(D.shouldNotify(S(), end + D.NOTIFY_WINDOW_MS), false);
});

test("saving the announced marker is not a settings change", () => {
  assert.equal(D.settingsKey(S({ notified: "2027-03-12T18:00" })), D.settingsKey(S()));
  assert.notEqual(D.settingsKey(S({ label: "Goa" })), D.settingsKey(S()));
});
