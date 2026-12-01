"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers");

load("common.js");
const Cal = load("calendar-shared.js");

const ev = (o) => Cal.normalizeEvent(Object.assign({ id: "e", title: "Event", date: "2026-01-31" }, o));

test("parseTime accepts the forgiving formats", () => {
  const cases = {
    "": "", "9": "09:00", "930": "09:30", "9:30": "09:30", "9.30": "09:30", "1430": "14:30",
    "9am": "09:00", "2:30pm": "14:30", "2:30 PM": "14:30", "12am": "00:00", "12pm": "12:00", "21:00": "21:00",
    "24": null, "9:75": null, "13pm": null, "0am": null, "noon": null, "12345": null
  };
  for (const [input, want] of Object.entries(cases)) assert.equal(Cal.parseTime(input), want, JSON.stringify(input));
});

test("fmtTime and timeRange", () => {
  assert.equal(Cal.fmtTime("14:30", false), "14:30");
  assert.equal(Cal.fmtTime("14:00", true, true), "2 PM");
  assert.equal(Cal.fmtTime("00:15", true), "12:15 AM");
  assert.equal(Cal.timeRange({ start: "" }, false), "All day");
  assert.equal(Cal.timeRange({ start: "09:00", end: "10:30" }, true), "9 AM–10:30 AM");
});

test("date validation knows leap years", () => {
  assert.ok(Cal.isValidDate("2024-02-29"));
  assert.ok(!Cal.isValidDate("2025-02-29"));
  assert.ok(!Cal.isValidDate("2026-13-01"));
  assert.ok(!Cal.isValidDate("2026-1-5"));
  assert.ok(!Cal.isValidDate(20260105));
});

test("date math", () => {
  assert.equal(Cal.addDays("2026-02-28", 1), "2026-03-01");
  assert.equal(Cal.addDays("2026-01-01", -1), "2025-12-31");
  assert.deepEqual(Cal.addMonths(2026, 12, 1), { y: 2027, m: 1 });
  assert.deepEqual(Cal.addMonths(2026, 1, -1), { y: 2025, m: 12 });
  assert.equal(Cal.weekday("2026-03-01"), 0);
  assert.equal(Cal.isoWeek("2026-01-01"), 1);
  assert.equal(Cal.isoWeek("2021-01-03"), 53);
  assert.equal(Cal.todayStr(new Date(2026, 0, 5, 23, 59)), "2026-01-05");
  assert.equal(Cal.relativeLabel("2026-01-06", "2026-01-05"), "Tomorrow");
  assert.equal(Cal.relativeLabel("2026-01-09", "2026-01-05"), "Fri, Jan 9");
});

test("monthGrid is always 6 weeks and honours the week start", () => {
  const mon = Cal.monthGrid(2026, 3, "mon");
  assert.equal(mon.length, 42);
  assert.equal(mon[0].date, "2026-02-23");
  assert.equal(mon[6].date, "2026-03-01");
  assert.equal(mon[0].inMonth, false);
  assert.equal(Cal.monthGrid(2026, 3, "sun")[0].date, "2026-03-01");
  assert.deepEqual(Cal.weekdayLabels("mon").slice(0, 2), ["Mon", "Tue"]);
});

test("recurrence: daily, weekly, and never before the start", () => {
  assert.ok(Cal.occursOn(ev({ repeat: "daily" }), "2026-06-01"));
  assert.ok(!Cal.occursOn(ev({ repeat: "daily" }), "2026-01-30"));
  assert.ok(Cal.occursOn(ev({ repeat: "weekly" }), "2026-02-07"));
  assert.ok(!Cal.occursOn(ev({ repeat: "weekly" }), "2026-02-08"));
  assert.ok(!Cal.occursOn(ev({ repeat: "none" }), "2026-02-01"));
});

test("recurrence: the 31st and Feb 29 fall back to the month's last day", () => {
  const monthly = ev({ repeat: "monthly" });
  assert.ok(Cal.occursOn(monthly, "2026-02-28"));
  assert.ok(Cal.occursOn(monthly, "2026-04-30"));
  assert.ok(!Cal.occursOn(monthly, "2026-04-29"));
  const leap = ev({ date: "2024-02-29", repeat: "yearly" });
  assert.ok(Cal.occursOn(leap, "2025-02-28"));
  assert.ok(Cal.occursOn(leap, "2028-02-29"));
  assert.ok(!Cal.occursOn(leap, "2028-02-28"));
});

test("eventsOn sorts all-day first, then by time, then title", () => {
  const list = [ev({ id: "a", title: "B", start: "10:00" }), ev({ id: "b", title: "Z" }), ev({ id: "c", title: "A", start: "10:00" }),
                ev({ id: "d", title: "Early", start: "08:00" })];
  assert.deepEqual(Cal.eventsOn(list, "2026-01-31").map(e => e.title), ["Z", "Early", "A", "B"]);
});

test("upcoming walks forward and respects the limit", () => {
  const daily = ev({ date: "2026-01-01", repeat: "daily" });
  assert.equal(Cal.upcoming([daily], "2026-01-01", 14).length, 14);
  assert.equal(Cal.upcoming([daily], "2026-01-01", 14, 3).length, 3);
  assert.equal(Cal.upcoming([daily], "2026-01-01", 14)[13].date, "2026-01-14");
});

test("normalizeEvent drops bad events and bad fields", () => {
  assert.equal(Cal.normalizeEvent({ title: " ", date: "2026-01-01" }), null);
  assert.equal(Cal.normalizeEvent({ title: "x", date: "2026-02-30" }), null);
  const e = ev({ start: "10:00", end: "09:00", color: "pink", repeat: "hourly", title: "y".repeat(300) });
  assert.equal(e.end, "", "end before start is dropped");
  assert.equal(e.color, "");
  assert.equal(e.repeat, "none");
  assert.equal(e.title.length, 120);
});

test("merge de-duplicates ids and clamps the agenda", () => {
  const S = Cal.merge({ agendaDays: 1000, events: [ev({ id: "same" }), ev({ id: "same" }), { title: "" }] });
  assert.equal(S.events.length, 2);
  assert.notEqual(S.events[0].id, S.events[1].id);
  assert.equal(S.agendaDays, 60);
});

test("validateDraft explains what's wrong", () => {
  const base = { title: "Standup", date: "2026-01-05", start: "", end: "", allDay: false };
  const err = (o) => Cal.validateDraft(Object.assign({}, base, o)).error;
  assert.match(err({ title: "" }), /title/);
  assert.match(err({ date: "2026-02-30" }), /valid day/);
  assert.match(err({ start: "25" }), /Start time/);
  assert.match(err({ end: "3pm" }), /start time/);
  assert.match(err({ start: "10", end: "9" }), /after the start/);
  const ok = Cal.validateDraft(Object.assign({}, base, { start: "930", end: "10am", repeat: "weekly" }));
  assert.equal(ok.ok, true);
  assert.deepEqual([ok.event.start, ok.event.end, ok.event.repeat], ["09:30", "10:00", "weekly"]);
  const allDay = Cal.validateDraft(Object.assign({}, base, { start: "9", allDay: true }));
  assert.equal(allDay.event.start, "");
});
