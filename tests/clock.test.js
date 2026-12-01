"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers");

load("common.js");
const CS = load("clock-shared.js");

// 2026-01-15 13:05:09 UTC (London is on UTC in January)
const T = new Date(Date.UTC(2026, 0, 15, 13, 5, 9));

test("merge caps cities at 4 and drops broken ones", () => {
  const many = Array.from({ length: 7 }, (_, i) => ({ name: "C" + i, tz: "UTC" }));
  assert.equal(CS.merge({ cities: many }).cities.length, CS.MAX_CITIES);
  assert.deepEqual(CS.merge({ cities: [null, { name: "x" }, { tz: "UTC" }] }).cities, [{ tz: "UTC" }]);
  assert.deepEqual(CS.merge({ cities: "nope" }).cities, CS.DEFAULTS.cities);
  assert.equal(CS.merge({ layout: "huge" }).layout, "dashboard");
});

test("merge doesn't share the default cities array between calls", () => {
  const a = CS.merge({});
  a.cities.push({ tz: "UTC" });
  assert.equal(CS.merge({}).cities.length, CS.DEFAULTS.cities.length);
});

test("timeParts in 24h and 12h", () => {
  assert.deepEqual(CS.timeParts(T, "Asia/Tokyo", false, true), { h: "22", m: "05", s: "09", period: null });
  assert.deepEqual(CS.timeParts(T, "America/New_York", true, false), { h: "08", m: "05", s: null, period: "AM" });
});

test("utcOffset handles half-hour zones and UTC", () => {
  assert.equal(CS.utcOffset(T, "Asia/Kolkata"), "UTC+5:30");
  assert.equal(CS.utcOffset(T, "UTC"), "UTC+0");
  assert.equal(CS.utcOffset(T, "America/New_York"), "UTC-5");
});

test("isDay: 06:00 to 18:00 local", () => {
  assert.equal(CS.isDay(T, "Europe/London"), true);
  assert.equal(CS.isDay(T, "Asia/Tokyo"), false);
});

test("dateText in every format", () => {
  const d = new Date(Date.UTC(2025, 2, 24, 12));
  assert.equal(CS.dateText(d, "UTC", "long"), "Monday, Mar 24 2025");
  assert.equal(CS.dateText(d, "UTC", "short"), "Mon, 24 Mar");
  assert.equal(CS.dateText(d, "UTC", "numeric"), "24/03/2025");
  assert.equal(CS.dateText(d, "UTC", "off"), "");
});

test("resolveCity: aliases, zone ids and city names", () => {
  const zones = CS.allTimeZones();
  assert.deepEqual(CS.resolveCity("  Mumbai ", zones), { name: "Mumbai", tz: "Asia/Kolkata" });
  assert.deepEqual(CS.resolveCity("europe/paris", zones), { name: "Paris", tz: "Europe/Paris" });
  assert.deepEqual(CS.resolveCity("tokyo", zones), { name: "Tokyo", tz: "Asia/Tokyo" });
  assert.equal(CS.resolveCity("Atlantis", zones), null);
  assert.equal(CS.resolveCity("", zones), null);
});

test("cityFromTz uses modern names", () => {
  assert.equal(CS.cityFromTz("Asia/Calcutta"), "Kolkata");
  assert.equal(CS.cityFromTz("America/Los_Angeles"), "Los Angeles");
});

test("displayName prefers the home label for the local city", () => {
  assert.equal(CS.displayName({ tz: "local" }, { homeLabel: " Thane " }), "Thane");
  assert.equal(CS.displayName({ tz: "Asia/Tokyo" }, {}), "Tokyo");
  assert.equal(CS.displayName({ name: "Office", tz: "Asia/Tokyo" }, {}), "Office");
});

test("timeSizeRem shrinks when seconds or AM/PM are added", () => {
  const base = CS.merge({ showSeconds: false });
  assert.ok(CS.timeSizeRem(CS.merge({ showSeconds: true })) < CS.timeSizeRem(base));
  assert.ok(CS.timeSizeRem(CS.merge({ showSeconds: false, hour12: true })) < CS.timeSizeRem(base));
});
