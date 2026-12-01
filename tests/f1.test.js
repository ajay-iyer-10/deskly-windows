"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { load, at } = require("./helpers");

load("common.js");
const F = load("f1-shared.js");

const MIN = 60e3, HOUR = 3600e3, DAY = 86400e3;

// Trimmed from api.jolpi.ca/ergast/f1/current.json (2026): a normal weekend and a sprint weekend.
const FIXTURE = {
  MRData: {
    RaceTable: {
      season: "2026",
      Races: [
        {
          season: "2026", round: "1", raceName: "Australian Grand Prix",
          Circuit: { circuitName: "Albert Park Grand Prix Circuit", Location: { locality: "Melbourne", country: "Australia" } },
          date: "2026-03-08", time: "04:00:00Z",
          FirstPractice: { date: "2026-03-06", time: "01:30:00Z" }, SecondPractice: { date: "2026-03-06", time: "05:00:00Z" },
          ThirdPractice: { date: "2026-03-07", time: "01:30:00Z" }, Qualifying: { date: "2026-03-07", time: "05:00:00Z" }
        },
        {
          season: "2026", round: "2", raceName: "Chinese Grand Prix",
          Circuit: { circuitName: "Shanghai International Circuit", Location: { locality: "Shanghai", country: "China" } },
          date: "2026-03-15", time: "07:00:00Z",
          FirstPractice: { date: "2026-03-13", time: "03:30:00Z" }, Qualifying: { date: "2026-03-14", time: "07:00:00Z" },
          Sprint: { date: "2026-03-14", time: "03:00:00Z" }, SprintQualifying: { date: "2026-03-13", time: "07:30:00Z" }
        }
      ]
    }
  }
};

const parsed = () => F.parseSchedule(FIXTURE);
const race = (name, start, extra) => Object.assign({ season: 2026, round: 1, name, circuit: "", locality: "", country: "", start, timeKnown: true, sessions: [{ label: "Race", start }] }, extra);

// ---------- merge ----------
test("defaults", () => {
  const S = F.merge({});
  assert.equal(S.layout, "standard");
  assert.equal(S.countdown, "race");
  assert.equal(S.hour12, false);
  assert.equal(S.refreshMin, 360);
});

test("merge survives garbage", () => {
  for (const g of [undefined, null, 42, "x", [], { layout: 7 }, { refreshMin: "soon" }, { countdown: {} }]) {
    const S = F.merge(g);
    assert.ok(F.LAYOUT_WIDTH_REM[S.layout]);
    assert.ok(["race", "next"].includes(S.countdown));
    assert.ok(S.refreshMin >= 60 && S.refreshMin <= 1440);
  }
});

test("choices and refresh interval clamp", () => {
  assert.equal(F.merge({ layout: "huge" }).layout, "standard");
  assert.equal(F.merge({ layout: "full" }).layout, "full");
  assert.equal(F.merge({ layout: "toString" }).layout, "standard");
  assert.equal(F.merge({ countdown: "next" }).countdown, "next");
  assert.equal(F.merge({ countdown: "never" }).countdown, "race");
  assert.equal(F.merge({ refreshMin: 5 }).refreshMin, 60);
  assert.equal(F.merge({ refreshMin: 99999 }).refreshMin, 1440);
  assert.equal(F.merge({ refreshMin: "x" }).refreshMin, 360);
});

test("merge is idempotent", () => {
  const once = F.merge({ layout: "full", refreshMin: 7, hour12: 1 });
  assert.deepEqual(F.merge(once), once);
});

test("settingsKey ignores the cache", () => {
  const a = F.merge({});
  const b = F.merge({ cache: { fetchedAt: 1, races: [] } });
  assert.equal(F.settingsKey(a), F.settingsKey(b));
  assert.notEqual(F.settingsKey(a), F.settingsKey(F.merge({ layout: "compact" })));
});

// ---------- request ----------
test("schedule URL", () => {
  assert.equal(F.buildScheduleUrl("current"), "https://api.jolpi.ca/ergast/f1/current.json?limit=100");
  assert.equal(F.buildScheduleUrl(2027), "https://api.jolpi.ca/ergast/f1/2027.json?limit=100");
  assert.ok(!F.buildScheduleUrl("../../x").includes(".."));
});

// ---------- parsing ----------
test("parseSchedule reads races and orders the sessions", () => {
  const p = parsed();
  assert.equal(p.season, 2026);
  assert.equal(p.races.length, 2);
  const [r1, r2] = p.races;
  assert.equal(r1.name, "Australian Grand Prix");
  assert.equal(r1.locality, "Melbourne");
  assert.equal(r1.start, Date.UTC(2026, 2, 8, 4, 0));
  assert.deepEqual(r1.sessions.map(s => s.label), ["Practice 1", "Practice 2", "Practice 3", "Qualifying", "Race"]);
  assert.deepEqual(r2.sessions.map(s => s.label), ["Practice 1", "Sprint qualifying", "Sprint", "Qualifying", "Race"]);
  assert.ok(r2.sessions.every((s, i, a) => i === 0 || a[i - 1].start <= s.start));
});

test("parseSchedule copes with missing times, junk races and old sprint naming", () => {
  const p = F.parseSchedule({ MRData: { RaceTable: { season: "2019", Races: [
    null, 5, { raceName: "No date" }, { date: "2019-01-01" },
    { season: "2019", round: "3", raceName: "Date Only GP", date: "2019-04-07", Sprint: { date: "2019-04-06" } },
    { season: "2019", round: "4", raceName: "Old Sprint GP", date: "2019-04-20", time: "12:00:00Z", SprintShootout: { date: "2019-04-19", time: "10:00:00Z" } }
  ] } } });
  assert.equal(p.races.length, 2);
  assert.equal(p.races[0].timeKnown, false);
  assert.deepEqual(p.races[0].sessions, []);
  assert.deepEqual(p.races[1].sessions.map(s => s.label), ["Sprint qualifying", "Race"]);
});

test("parseSchedule rejects an unexpected response and accepts an empty season", () => {
  for (const bad of [null, {}, { MRData: {} }, { MRData: { RaceTable: { Races: "x" } } }]) assert.throws(() => F.parseSchedule(bad));
  assert.deepEqual(F.parseSchedule({ MRData: { RaceTable: { season: "2027", Races: [] } } }), { season: 2027, races: [] });
});

test("text from the network is truncated", () => {
  const p = F.parseSchedule({ MRData: { RaceTable: { season: "2026", Races: [{ raceName: "x".repeat(500), date: "2026-05-01", time: "10:00:00Z" }] } } });
  assert.equal(p.races[0].name.length, 80);
});

// ---------- choosing the race ----------
test("nextRace picks the first race that hasn't finished", () => {
  const [r1, r2] = parsed().races;
  assert.equal(F.nextRace([r2, r1], r1.start - DAY).name, r1.name);
  assert.equal(F.nextRace([r1, r2], r1.start + HOUR).name, r1.name);          // under way
  assert.equal(F.nextRace([r1, r2], r1.start + 3 * HOUR).name, r2.name);      // finished
  assert.equal(F.nextRace([r1, r2], r2.start + DAY), null);                   // season over
  assert.equal(F.nextRace([], 0), null);
  assert.equal(F.nextRace(undefined, 0), null);
});

test("a race with no start time stays next until the end of its day", () => {
  const r = race("Date Only GP", Date.UTC(2026, 3, 7), { timeKnown: false, sessions: [] });
  assert.equal(F.nextRace([r], r.start + 20 * HOUR).name, "Date Only GP");
  assert.equal(F.nextRace([r], r.start + 30 * HOUR), null);
});

test("isLive covers the first two hours after the start", () => {
  const r = race("A", 1000 * HOUR);
  assert.equal(F.isLive(r, r.start - 1), false);
  assert.equal(F.isLive(r, r.start), true);
  assert.equal(F.isLive(r, r.start + F.RACE_MS - 1), true);
  assert.equal(F.isLive(r, r.start + F.RACE_MS), false);
});

test("keepRaces merges seasons, drops finished races and is sorted", () => {
  const a = { races: [race("old", 100 * HOUR), race("b", 900 * HOUR)] };
  const b = { races: [race("c", 800 * HOUR)] };
  assert.deepEqual(F.keepRaces([a, b], 500 * HOUR).map(r => r.name), ["c", "b"]);
  const many = { races: Array.from({ length: 80 }, (_, i) => race("r" + i, (1000 + i) * HOUR)) };
  assert.equal(F.keepRaces([many], 0).length, 30);
});

test("countdownTarget: race, or the next session of the weekend", () => {
  const r2 = parsed().races[1];
  const before = r2.sessions[0].start - HOUR;
  assert.deepEqual(F.countdownTarget(r2, before, "race"), { label: "Race", at: r2.start });
  assert.equal(F.countdownTarget(r2, before, "next").label, "Practice 1");
  const afterQuali = r2.sessions.find(s => s.label === "Qualifying").start + MIN;
  assert.equal(F.countdownTarget(r2, afterQuali, "next").label, "Race");
  assert.equal(F.countdownTarget(r2, r2.start + MIN, "next"), null);
  assert.equal(F.countdownTarget(r2, r2.start + MIN, "race"), null);
  assert.equal(F.countdownTarget(null, 0, "race"), null);
});

// ---------- countdown ----------
test("countdownParts", () => {
  assert.deepEqual(F.countdownParts(12 * DAY + 4 * HOUR + 31 * MIN + 59e3), { days: 12, hours: 4, mins: 31 });
  assert.deepEqual(F.countdownParts(59e3), { days: 0, hours: 0, mins: 0 });
  assert.deepEqual(F.countdownParts(-5000), { days: 0, hours: 0, mins: 0 });
  assert.deepEqual(F.countdownParts(NaN), { days: 0, hours: 0, mins: 0 });
});

// ---------- formatting ----------
test("time and day labels", () => {
  const now = at(2026, 3, 10, 9, 0);
  assert.equal(F.timeLabel(at(2026, 3, 14, 15, 5), false), "15:05");
  assert.equal(F.timeLabel(at(2026, 3, 14, 15, 5), true), "3:05 PM");
  assert.equal(F.timeLabel(at(2026, 3, 14, 0, 30), true), "12:30 AM");
  assert.equal(F.dayLabel(at(2026, 3, 10, 22, 0), now), "Today");
  assert.equal(F.dayLabel(at(2026, 3, 11, 1, 0), now), "Tomorrow");
  assert.equal(F.dayLabel(at(2026, 3, 14, 12, 0), now), "Sat 14 Mar");
  assert.equal(F.dateLabel(at(2026, 5, 3, 12, 0)), "3 May");
});

test("age text and place text", () => {
  assert.equal(F.ageText(10e3), "just now");
  assert.equal(F.ageText(5 * MIN), "5 min ago");
  assert.equal(F.ageText(3 * HOUR), "3 h ago");
  assert.equal(F.ageText(2 * DAY), "2 d ago");
  assert.equal(F.placeText({ locality: "Miami", country: "USA" }), "Miami, USA");
  assert.equal(F.placeText({ locality: "", country: "Monaco" }), "Monaco");
});

// ---------- caching / retry ----------
test("isFresh", () => {
  assert.equal(F.isFresh(null, 360, 0), false);
  assert.equal(F.isFresh({ fetchedAt: 0 }, 360, 359 * MIN), true);
  assert.equal(F.isFresh({ fetchedAt: 0 }, 360, 360 * MIN), false);
});

test("retry delays back off 1, 2, 5, 10 min and never exceed the refresh interval", () => {
  assert.deepEqual([1, 2, 3, 4, 9].map(n => F.retryDelayMs(n, 360)), [MIN, 2 * MIN, 5 * MIN, 10 * MIN, 10 * MIN]);
  assert.equal(F.retryDelayMs(4, 60), 10 * MIN);
});

test("normalizeCache repairs or drops what's on disk", () => {
  for (const bad of [undefined, null, 5, "x", {}, { fetchedAt: "a", races: [] }, { fetchedAt: 1 }]) assert.equal(F.normalizeCache(bad), null);
  const c = F.normalizeCache({ fetchedAt: 5, season: "2026", races: [null, { name: 4 }, race("ok", 10), { name: "nosessions", start: 1 }] });
  assert.equal(c.fetchedAt, 5);
  assert.equal(c.season, 2026);
  assert.deepEqual(c.races.map(r => r.name), ["ok"]);
});
