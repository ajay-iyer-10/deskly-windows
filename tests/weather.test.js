"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers");

load("common.js");
const W = load("weather-shared.js");

const MIN = 60000;
const BERLIN = { name: "Berlin", admin1: "Berlin", country: "Germany", lat: 52.52437, lon: 13.41053, tz: "Europe/Berlin" };

// A trimmed Open-Meteo response: Berlin, UTC+1, current hour 10:00 on 2026-01-15.
function forecastJson() {
  const hours = [];
  for (let h = 8; h < 24; h++) hours.push("2026-01-15T" + String(h).padStart(2, "0") + ":00");
  return {
    timezone: "Europe/Berlin",
    utc_offset_seconds: 3600,
    current: { time: "2026-01-15T10:15", temperature_2m: 3.4, apparent_temperature: -0.2, relative_humidity_2m: 81,
               weather_code: 3, is_day: 1, wind_speed_10m: 14.2, wind_direction_10m: 250, precipitation: 0 },
    hourly: { time: hours, temperature_2m: hours.map((_, i) => i), weather_code: hours.map(() => 3),
              precipitation_probability: hours.map(() => 10), is_day: hours.map((_, i) => (i < 8 ? 1 : 0)) },
    daily: { time: ["2026-01-14", "2026-01-15", "2026-01-16", "2026-01-17"], weather_code: [3, 3, 61, 0],
             temperature_2m_max: [4, 5, 6, 7], temperature_2m_min: [-1, 0, 1, 2],
             precipitation_probability_max: [0, 10, 80, 0], uv_index_max: [1, 1, 0.5, 2],
             sunrise: ["2026-01-14T08:10", "2026-01-15T08:09", "2026-01-16T08:08", "2026-01-17T08:07"],
             sunset: ["2026-01-14T16:20", "2026-01-15T16:22", "2026-01-16T16:23", "2026-01-17T16:25"] }
  };
}
// 10:30 in Berlin
const NOW = Date.UTC(2026, 0, 15, 9, 30);

test("normalizeLocation rejects bad coordinates and empty names", () => {
  assert.deepEqual(W.normalizeLocation(BERLIN), BERLIN);
  assert.equal(W.normalizeLocation(Object.assign({}, BERLIN, { lat: 91 })), null);
  assert.equal(W.normalizeLocation(Object.assign({}, BERLIN, { lon: "east" })), null);
  assert.equal(W.normalizeLocation(Object.assign({}, BERLIN, { name: "  " })), null);
  assert.equal(W.normalizeLocation(Object.assign({}, BERLIN, { name: "x".repeat(200) })).name.length, 80);
});

test("merge never fetches faster than every 10 minutes", () => {
  assert.equal(W.merge({ refreshMin: 1 }).refreshMin, 10);
  assert.equal(W.merge({ refreshMin: 999 }).refreshMin, 180);
  assert.equal(W.merge({ windUnit: "knots" }).windUnit, "kmh");
});

test("settingsKey ignores the cache; fetchKey only cares about place and refresh", () => {
  const S = W.merge({ location: BERLIN });
  assert.equal(W.settingsKey(Object.assign({}, S, { cache: { fetchedAt: 1 } })), W.settingsKey(S));
  assert.equal(W.fetchKey(S), W.fetchKey(W.merge({ location: BERLIN, tempUnit: "F", layout: "full" })));
  assert.notEqual(W.fetchKey(S), W.fetchKey(W.merge({ location: BERLIN, refreshMin: 60 })));
});

test("request URLs", () => {
  const url = W.buildForecastUrl(BERLIN);
  assert.ok(url.startsWith("https://api.open-meteo.com/v1/forecast?"));
  assert.match(url, /latitude=52\.5244&longitude=13\.4105/);
  assert.match(url, /timezone=auto/);
  assert.match(W.buildGeoUrl(" São Paulo "), /name=S%C3%A3o%20Paulo&/);
});

test("parseGeo handles no matches, errors and bad rows", () => {
  assert.deepEqual(W.parseGeo({}), []);
  assert.throws(() => W.parseGeo({ error: true, reason: "Bad query" }), /Bad query/);
  const out = W.parseGeo({ results: [
    { name: "Paris", admin1: "Île-de-France", country: "France", latitude: 48.85, longitude: 2.35, timezone: "Europe/Paris" },
    { name: "Nowhere", latitude: 999, longitude: 0 }
  ] });
  assert.equal(out.length, 1);
  assert.equal(out[0].tz, "Europe/Paris");
});

test("placeLabel drops repeated parts", () => {
  assert.equal(W.placeLabel(BERLIN), "Berlin, Germany");
  assert.equal(W.placeLabel(null), "");
});

test("parseForecast trims to the current hour onwards", () => {
  const m = W.parseForecast(forecastJson());
  assert.equal(m.offset, 3600);
  assert.equal(m.current.temp, 3.4);
  assert.equal(m.hourly[0].t, "2026-01-15T10:00");
  assert.equal(m.daily.length, 4);
  assert.throws(() => W.parseForecast({ error: true, reason: "nope" }), /nope/);
  assert.throws(() => W.parseForecast({ current: {} }), /Unexpected/);
});

test("upcomingHours and upcomingDays use the location's clock, not the PC's", () => {
  const m = W.parseForecast(forecastJson());
  const hrs = W.upcomingHours(m, NOW, 6);
  assert.equal(hrs.length, 6);
  assert.equal(hrs[0].isNow, true);
  assert.equal(hrs[0].t, "2026-01-15T10:00");
  const days = W.upcomingDays(m, NOW, 5);
  assert.deepEqual(days.map(d => d.label), ["Today", "Tomorrow", "Sat"], "yesterday is skipped");
});

test("isDayNow uses sunrise/sunset, not the cached flag", () => {
  const m = W.parseForecast(forecastJson());
  assert.equal(W.isDayNow(m, NOW), true);
  assert.equal(W.isDayNow(m, Date.UTC(2026, 0, 15, 17, 0)), false, "18:00 in Berlin");
});

test("formatting helpers", () => {
  assert.equal(W.toTemp(0, "F"), 32);
  assert.equal(W.toTemp(null, "C"), null);
  assert.equal(W.toWind(100, "mph"), 62);
  assert.deepEqual([350, 45, 180, -90, null].map(W.compass), ["N", "NE", "S", "W", ""]);
  assert.equal(W.hourLabel("2026-01-15T14:00", true), "2 PM");
  assert.equal(W.hourLabel("2026-01-15T00:00", true), "12 AM");
  assert.equal(W.timeOfDay("2026-01-15T06:42", false), "06:42");
  assert.equal(W.timeOfDay("2026-01-15T06:42", true), "6:42 AM");
  assert.deepEqual([0, 5 * MIN, 90 * MIN, 50 * 60 * MIN].map(W.ageText), ["just now", "5 min ago", "1 h ago", "2 d ago"]);
  assert.deepEqual([null, 2, 5, 7, 10, 11].map(W.uvLevel), ["", "Low", "Moderate", "High", "Very high", "Extreme"]);
});

test("cache freshness and retry back-off", () => {
  assert.equal(W.isFresh(null, 30, NOW), false);
  assert.equal(W.isFresh({ fetchedAt: NOW - 29 * MIN }, 30, NOW), true);
  assert.equal(W.isFresh({ fetchedAt: NOW - 30 * MIN }, 30, NOW), false);
  assert.deepEqual([1, 2, 3, 4, 9].map(n => W.retryDelayMs(n, 30)), [1, 2, 5, 10, 10].map(m => m * MIN));
  assert.equal(W.retryDelayMs(4, 10), 10 * MIN);
});

test("every weather code and icon renders", () => {
  assert.deepEqual(W.describe(12345), { text: "Unknown", icon: "cloud" });
  assert.equal(W.describe(95).icon, "thunder");
  for (const name of W.ICON_NAMES) {
    for (const day of [true, false]) assert.match(W.iconSvg(name, day), /^<svg class="wi"[\s\S]*<\/svg>$/);
  }
});
