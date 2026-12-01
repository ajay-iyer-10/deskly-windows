"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers");

load("common.js");
const N = load("sticky-notes-shared.js");

const note = (id, text = "", color = "") => ({ id, text, color });

// ---------- merge ----------
test("defaults start with one empty note that is open", () => {
  const S = N.merge({});
  assert.deepEqual(S.notes, [note("note-1")]);
  assert.equal(S.activeId, "note-1");
  assert.equal(S.layout, "standard");
});

test("merge survives garbage and always leaves at least one note", () => {
  for (const g of [undefined, null, 42, "x", [], { notes: "nope" }, { notes: null }, { notes: [] }, { notes: [null, 7, "a"] }]) {
    const S = N.merge(g);
    assert.ok(S.notes.length >= 1);
    assert.ok(S.notes.some(n => n.id === S.activeId));
  }
});

test("text size and visible lines clamp to their limits", () => {
  assert.equal(N.merge({ textSize: 5 }).textSize, 80);
  assert.equal(N.merge({ textSize: 999 }).textSize, 160);
  assert.equal(N.merge({ textSize: "big" }).textSize, 100);
  assert.equal(N.merge({ rows: 1 }).rows, 4);
  assert.equal(N.merge({ rows: 99 }).rows, 20);
  assert.equal(N.merge({ rows: 7.6 }).rows, 8);
});

test("an unknown layout falls back to standard", () => {
  assert.equal(N.merge({ layout: "huge" }).layout, "standard");
  assert.equal(N.merge({ layout: "compact" }).layout, "compact");
});

test("an unknown active note falls back to the first one", () => {
  const notes = [note("a"), note("b")];
  assert.equal(N.merge({ notes, activeId: "b" }).activeId, "b");
  assert.equal(N.merge({ notes, activeId: "gone" }).activeId, "a");
});

// ---------- normalizeNotes ----------
test("notes are sanitized: text truncated, bad colors cleared, duplicate or missing ids replaced", () => {
  const out = N.normalizeNotes([
    { id: "a", text: "x".repeat(N.MAX_TEXT + 50), color: "#123456" },
    { id: "a", text: "dup", color: N.COLORS[0] },
    { text: 5 },
    { id: "b", text: null }
  ]);
  assert.equal(out.length, 4);
  assert.equal(out[0].text.length, N.MAX_TEXT);
  assert.equal(out[0].color, "");
  assert.equal(out[1].color, N.COLORS[0]);
  assert.equal(new Set(out.map(n => n.id)).size, 4, "ids must be unique");
  assert.equal(out[2].text, "5");
  assert.equal(out[3].text, "");
});

test("the note list is capped", () => {
  const many = Array.from({ length: N.MAX_NOTES + 5 }, (_, i) => note("n" + i));
  assert.equal(N.normalizeNotes(many).length, N.MAX_NOTES);
});

test("merge is idempotent for saved notes", () => {
  const S = N.merge({ notes: [note("a", "hello", N.COLORS[1]), note("b", "two")], activeId: "b" });
  assert.deepEqual(N.merge(S), S);
});

// ---------- editing ----------
test("setText and setColor change only the target note and never mutate the input", () => {
  const notes = [note("a", "one"), note("b", "two")];
  const out = N.setText(notes, "b", "changed");
  assert.equal(out[1].text, "changed");
  assert.equal(out[0], notes[0]);
  assert.equal(notes[1].text, "two");
  assert.equal(N.setColor(notes, "a", N.COLORS[2])[0].color, N.COLORS[2]);
  assert.equal(N.setColor(notes, "a", "#000000")[0].color, "");
  assert.equal(N.setText(notes, "a", "y".repeat(N.MAX_TEXT + 1))[0].text.length, N.MAX_TEXT);
});

test("addNote appends an empty note and stops at the limit", () => {
  const one = [note("a", "x")];
  const two = N.addNote(one, "b");
  assert.deepEqual(two, [note("a", "x"), note("b")]);
  assert.equal(one.length, 1);
  const full = Array.from({ length: N.MAX_NOTES }, (_, i) => note("n" + i));
  assert.equal(N.addNote(full), full);
});

test("removeNote drops the note, but the last one is emptied, not removed", () => {
  const notes = [note("a", "1"), note("b", "2"), note("c", "3")];
  assert.deepEqual(N.removeNote(notes, "b").map(n => n.id), ["a", "c"]);
  assert.equal(N.removeNote(notes, "zzz"), notes);
  assert.deepEqual(N.removeNote([note("only", "text", N.COLORS[0])], "only"), [note("only")]);
});

test("after deleting, the next note takes its place; the last note falls back to the one before", () => {
  const notes = [note("a"), note("b"), note("c")];
  assert.equal(N.nextActiveAfterRemove(notes, "a"), "b");
  assert.equal(N.nextActiveAfterRemove(notes, "b"), "c");
  assert.equal(N.nextActiveAfterRemove(notes, "c"), "b");
  assert.equal(N.nextActiveAfterRemove([note("a")], "a"), "a");
});

test("pickActive keeps a valid id and repairs a missing one", () => {
  const notes = [note("a"), note("b")];
  assert.equal(N.pickActive(notes, "b"), "b");
  assert.equal(N.pickActive(notes, undefined), "a");
});

test("noteTitle is the first non-empty line, shortened", () => {
  assert.equal(N.noteTitle(note("a", "\n  \n  Buy milk \nmore")), "Buy milk");
  assert.equal(N.noteTitle(note("a", "")), "Empty note");
  assert.equal(N.noteTitle(null), "Empty note");
  const long = N.noteTitle(note("a", "x".repeat(60)));
  assert.equal(long.length, 28);
  assert.ok(long.endsWith("…"));
});

test("makeId makes distinct ids", () => {
  assert.notEqual(N.makeId(), N.makeId());
});

// ---------- settingsKey ----------
test("typing, switching notes and saving never change the settings key", () => {
  const a = N.merge({ notes: [note("a", "one"), note("b")], activeId: "a" });
  const b = N.merge({ notes: [note("a", "one more word"), note("b")], activeId: "b", notesRev: "r1" });
  assert.equal(N.settingsKey(a), N.settingsKey(b));
  assert.notEqual(N.settingsKey(a), N.settingsKey(N.merge({ rows: 12 })));
  assert.notEqual(N.settingsKey(a), N.settingsKey(N.merge({ theme: "dark" })));
});
