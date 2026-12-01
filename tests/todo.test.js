"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers");

load("common.js");
const T = load("todo-shared.js");

const task = (id, text = id, done = false, doneAt = 0) => ({ id, text, done, doneAt });
const HOUR = 3600e3;

// ---------- merge ----------
test("defaults start with an empty standard list", () => {
  const S = T.merge({});
  assert.deepEqual(S.tasks, []);
  assert.equal(S.layout, "standard");
  assert.equal(S.hideCompleted, false);
  assert.equal(S.clearAfter, "off");
});

test("merge survives garbage", () => {
  for (const g of [undefined, null, 42, "x", [], { tasks: "nope" }, { tasks: null }, { tasks: [null, 7, "a", {}] }]) {
    const S = T.merge(g);
    assert.ok(Array.isArray(S.tasks));
    assert.deepEqual(S.tasks, []);
  }
});

test("visible tasks clamp and unknown choices fall back", () => {
  assert.equal(T.merge({ rows: 1 }).rows, 3);
  assert.equal(T.merge({ rows: 99 }).rows, 12);
  assert.equal(T.merge({ rows: "x" }).rows, 6);
  assert.equal(T.merge({ layout: "huge" }).layout, "standard");
  assert.equal(T.merge({ layout: "compact" }).layout, "compact");
  assert.equal(T.merge({ clearAfter: "never" }).clearAfter, "off");
  assert.equal(T.merge({ clearAfter: "7d" }).clearAfter, "7d");
  assert.equal(T.merge({ clearAfter: "toString" }).clearAfter, "off");
});

test("merge is idempotent for saved tasks", () => {
  const S = T.merge({ tasks: [task("a", "one"), task("b", "two", true, 5)], clearAfter: "1d", hideCompleted: true });
  assert.deepEqual(T.merge(S), S);
});

// ---------- normalizeTasks ----------
test("tasks are sanitized: text trimmed and truncated, empties dropped, duplicate or missing ids replaced", () => {
  const out = T.normalizeTasks([
    { id: "a", text: "  spaced \n out  " },
    { id: "a", text: "dup" },
    { text: 5 },
    { id: "b", text: "   " },
    { id: "c", text: "x".repeat(T.MAX_TEXT + 50), done: "yes" },
    { id: "d", text: "done", done: true, doneAt: -4 }
  ]);
  assert.equal(out.length, 5, "the blank task is dropped");
  assert.equal(out[0].text, "spaced out");
  assert.equal(out[2].text, "5");
  assert.equal(new Set(out.map(t => t.id)).size, 5, "ids must be unique");
  assert.equal(out[3].text.length, T.MAX_TEXT);
  assert.equal(out[3].done, false, "only a real true counts as done");
  assert.equal(out[4].doneAt, 0);
});

test("the task list is capped", () => {
  const many = Array.from({ length: T.MAX_TASKS + 5 }, (_, i) => task("t" + i));
  assert.equal(T.normalizeTasks(many).length, T.MAX_TASKS);
});

// ---------- editing ----------
test("addTask appends a trimmed task, ignores empty text and stops at the limit", () => {
  const one = [task("a")];
  const two = T.addTask(one, "  buy milk ", "b");
  assert.deepEqual(two, [task("a"), task("b", "buy milk")]);
  assert.equal(one.length, 1);
  assert.equal(T.addTask(one, "   "), one);
  const full = Array.from({ length: T.MAX_TASKS }, (_, i) => task("t" + i));
  assert.equal(T.addTask(full, "more"), full);
});

test("toggleTask ticks with a time, unticks back to zero and never mutates", () => {
  const tasks = [task("a"), task("b")];
  const ticked = T.toggleTask(tasks, "b", 1000);
  assert.deepEqual(ticked[1], task("b", "b", true, 1000));
  assert.equal(tasks[1].done, false);
  assert.deepEqual(T.toggleTask(ticked, "b", 2000)[1], task("b"));
});

test("removeTask and removeDone", () => {
  const tasks = [task("a"), task("b", "b", true, 1), task("c")];
  assert.deepEqual(T.removeTask(tasks, "a").map(t => t.id), ["b", "c"]);
  assert.equal(T.removeTask(tasks, "zzz"), tasks);
  assert.deepEqual(T.removeDone(tasks).map(t => t.id), ["a", "c"]);
  const none = [task("a")];
  assert.equal(T.removeDone(none), none);
});

test("moveTask swaps with the neighbour and stops at the ends", () => {
  const tasks = [task("a"), task("b"), task("c")];
  assert.deepEqual(T.moveTask(tasks, "b", -1).map(t => t.id), ["b", "a", "c"]);
  assert.deepEqual(T.moveTask(tasks, "b", 1).map(t => t.id), ["a", "c", "b"]);
  assert.equal(T.moveTask(tasks, "a", -1), tasks);
  assert.equal(T.moveTask(tasks, "c", 1), tasks);
  assert.equal(T.moveTask(tasks, "zzz", 1), tasks);
  assert.equal(T.moveTask(tasks, "a", 2), tasks);
});

test("moveTask skips hidden completed tasks so the move is visible", () => {
  const tasks = [task("a"), task("x", "x", true, 1), task("b")];
  assert.deepEqual(T.moveTask(tasks, "b", -1, true).map(t => t.id), ["b", "x", "a"]);
  assert.deepEqual(T.moveTask(tasks, "b", -1, false).map(t => t.id), ["a", "b", "x"]);
  assert.equal(T.moveTask([task("a"), task("x", "x", true, 1)], "a", 1, true).length, 2);
});

// ---------- auto-clear ----------
test("clearExpired removes only ticked tasks older than the limit", () => {
  const now = 10 * HOUR;
  const tasks = [task("open"), task("old", "old", true, now - 2 * HOUR), task("new", "new", true, now - 10 * 60e3)];
  assert.deepEqual(T.clearExpired(tasks, now, "1h").map(t => t.id), ["open", "new"]);
  assert.equal(T.clearExpired(tasks, now, "off"), tasks);
  assert.equal(T.clearExpired(tasks, now, "7d"), tasks);
  assert.equal(T.clearExpired(tasks, now, "bogus"), tasks);
});

test("a task ticked exactly at the limit is cleared", () => {
  assert.equal(T.clearExpired([task("a", "a", true, 0 + 1)], 1 + HOUR, "1h").length, 0);
});

// ---------- display helpers ----------
test("visibleTasks, counts and summary", () => {
  const tasks = [task("a"), task("b", "b", true, 1), task("c", "c", true, 1)];
  assert.deepEqual(T.visibleTasks(tasks, true).map(t => t.id), ["a"]);
  assert.equal(T.visibleTasks(tasks, false).length, 3);
  assert.deepEqual(T.counts(tasks), { done: 2, total: 3 });
  assert.equal(T.summary(tasks), "2 of 3 done");
  assert.equal(T.summary([task("a", "a", true, 1)]), "All done");
  assert.equal(T.summary([]), "Nothing to do");
});

test("makeId makes distinct ids", () => {
  assert.notEqual(T.makeId(), T.makeId());
});

// ---------- settingsKey ----------
test("adding, ticking and saving tasks never change the settings key", () => {
  const a = T.merge({ tasks: [task("a")] });
  const b = T.merge({ tasks: [task("a", "a", true, 5), task("b")], tasksRev: "r1" });
  assert.equal(T.settingsKey(a), T.settingsKey(b));
  assert.notEqual(T.settingsKey(a), T.settingsKey(T.merge({ rows: 10 })));
  assert.notEqual(T.settingsKey(a), T.settingsKey(T.merge({ hideCompleted: true })));
});
