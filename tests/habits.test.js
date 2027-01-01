"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { load, at } = require("./helpers");

load("common.js");
const H = load("habits-shared.js");

const TODAY = "2027-01-01";   // a Friday
const habit = (id, done, since = "2026-01-01") => ({ id, name: id, since, done });

test("merge repairs settings and bad habits", () => {
  assert.equal(H.merge({ layout: "huge" }).layout, "full");
  assert.equal(H.merge({ history: 5 }).history, 0);
  const S = H.merge({ habits: [null, { name: "  " }, { id: "a", name: " Read \n more ", done: ["2026-02-30", "x", TODAY, TODAY] },
    { id: "a", name: "Twin" }] });
  assert.equal(S.habits.length, 2);
  assert.deepEqual(S.habits[0], { id: "a", name: "Read more", since: TODAY, done: [TODAY] });
  assert.notEqual(S.habits[1].id, "a");
});

test("habits, names and history are capped", () => {
  const many = Array.from({ length: 30 }, (_, i) => ({ id: "h" + i, name: "x".repeat(99) }));
  const S = H.merge({ habits: many });
  assert.equal(S.habits.length, H.MAX_HABITS);
  assert.equal(S.habits[0].name.length, H.MAX_NAME);
  const done = Array.from({ length: H.MAX_DAYS + 10 }, (_, i) => H.addDays(TODAY, -i));
  const kept = H.merge({ habits: [habit("a", done)] }).habits[0].done;
  assert.equal(kept.length, H.MAX_DAYS);
  assert.equal(kept[kept.length - 1], TODAY);
});

test("day keys are local calendar days", () => {
  assert.equal(H.dayKey(at(2027, 1, 1, 0, 0)), TODAY);
  assert.equal(H.dayKey(at(2027, 1, 1, 23, 59)), TODAY);
  assert.equal(H.addDays(TODAY, -1), "2026-12-31");
  assert.equal(H.weekday(TODAY), 4);
});

test("add and remove habits", () => {
  const one = H.addHabit([], "Walk", TODAY, "w");
  assert.deepEqual(one, [{ id: "w", name: "Walk", since: TODAY, done: [] }]);
  assert.equal(H.addHabit(one, "   ", TODAY), one);
  assert.deepEqual(H.removeHabit(one, "w"), []);
  assert.equal(H.removeHabit(one, "nope"), one);
});

test("renaming keeps the history and ignores blank names", () => {
  const before = [habit("a", [TODAY])];
  const after = H.renameHabit(before, "a", "  Walk  the dog ");
  assert.deepEqual(after[0], { id: "a", name: "Walk the dog", since: "2026-01-01", done: [TODAY] });
  assert.equal(before[0].name, "a");
  assert.equal(H.renameHabit(before, "a", "   "), before);
  assert.equal(H.renameHabit(before, "a", "a"), before);
  assert.equal(H.renameHabit(before, "nope", "x"), before);
});

test("toggling changes only today and doesn't mutate", () => {
  const before = [habit("a", ["2026-12-30"])];
  const ticked = H.toggleToday(before, "a", TODAY);
  assert.deepEqual(ticked[0].done, ["2026-12-30", TODAY]);
  assert.deepEqual(before[0].done, ["2026-12-30"]);
  assert.deepEqual(H.toggleToday(ticked, "a", TODAY)[0].done, ["2026-12-30"]);
});

test("streak survives an unticked today but not a missed day", () => {
  assert.equal(H.streak(habit("a", []), TODAY), 0);
  assert.equal(H.streak(habit("a", ["2026-12-30", "2026-12-31"]), TODAY), 2);
  assert.equal(H.streak(habit("a", ["2026-12-30", "2026-12-31", TODAY]), TODAY), 3);
  assert.equal(H.streak(habit("a", ["2026-12-30"]), TODAY), 0);
});

test("heatmap level is the share of habits done that day", () => {
  const habits = [habit("a", [TODAY]), habit("b", []), habit("c", []), habit("d", [])];
  assert.deepEqual(H.dayStats(habits, TODAY), { done: 1, total: 4, level: 1 });
  assert.equal(H.dayStats(habits.slice(0, 2), TODAY).level, 2);
  assert.equal(H.dayStats(habits.slice(0, 1), TODAY).level, 4);
  assert.equal(H.dayStats(habits, TODAY, "a").level, 3);
  assert.equal(H.dayStats(habits, TODAY, "b").level, 0);
});

test("a new habit doesn't fade the days before it was added", () => {
  const habits = [habit("a", ["2026-12-01"]), habit("new", [], TODAY)];
  assert.deepEqual(H.dayStats(habits, "2026-12-01"), { done: 1, total: 1, level: 4 });
  assert.equal(H.dayStats(habits, TODAY).total, 2);
});

test("heatmap grid: Monday weeks, no future days, month labels", () => {
  const weeks = H.heatmapWeeks(TODAY, 16);
  assert.equal(weeks.length, 16);
  assert.equal(weeks[15].days[0], "2026-12-28");
  assert.deepEqual(weeks[15].days.slice(4), [TODAY, null, null]);
  assert.equal(weeks[0].days[0], "2026-09-14");
  assert.deepEqual(weeks.map(w => w.month).filter(Boolean), ["Sep", "Oct", "Nov", "Dec"]);
});

test("weeks shown follows the layout unless set", () => {
  assert.equal(H.weeksShown(H.merge({ layout: "standard" })), 16);
  assert.equal(H.weeksShown(H.merge({ layout: "full" })), 26);
  assert.equal(H.weeksShown(H.merge({ layout: "full", history: 13 })), 13);
});

test("last days end today, and days are described in words", () => {
  const days = H.lastDays(TODAY, 7);
  assert.equal(days.length, 7);
  assert.equal(days[0], "2026-12-26");
  assert.equal(days[6], TODAY);
  const habits = [habit("a", [TODAY]), habit("b", [])];
  assert.equal(H.describeDay(habits, TODAY), "Fri, 1 Jan: 1 of 2 done");
  assert.equal(H.describeDay(habits, TODAY, "b"), "Fri, 1 Jan: not done");
  assert.equal(H.describeDay([habit("n", [], TODAY)], "2026-12-31"), "Thu, 31 Dec: nothing tracked");
});

test("settingsKey ignores habits", () => {
  const a = H.merge({}), b = H.merge({ habits: [habit("a", [TODAY])], habitsRev: "r" });
  assert.equal(H.settingsKey(a), H.settingsKey(b));
});
