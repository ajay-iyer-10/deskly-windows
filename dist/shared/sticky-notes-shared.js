/* Sticky Notes logic: settings, note list helpers. Pure functions (no DOM), tested in Node. */
(function (root) {
  "use strict";
  const C = root.WidgetCommon || (typeof require !== "undefined" ? require("./common.js") : null);

  const COLORS = ["#f5a524", "#ef4444", "#34c759", "#4aa3ff", "#af52de", "#14b8a6"];
  const MAX_NOTES = 12;
  const MAX_TEXT = 5000;
  const LAYOUT_WIDTH_REM = { compact: 15, standard: 19 };

  const DEFAULTS = Object.assign({}, C.APPEARANCE_DEFAULTS, {
    layout: "standard",     // compact | standard
    textSize: 100,          // percent of the base note text size, 80-160
    rows: 8,                // visible lines before the note scrolls, 4-20
    notes: [{ id: "note-1", text: "", color: "" }],   // user content: kept by "Reset to defaults"
    activeId: "note-1"      // last note shown (saved state, not a setting)
  });

  // ---------- notes ----------
  // only "make a fresh id" style helpers read the clock
  function makeId() { return "n" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  const blank = (id, color) => ({ id: id || makeId(), text: "", color: COLORS.includes(color) ? color : "" });

  // Repairs whatever is on disk: array of {id, text, color}, unique ids, capped, never empty.
  function normalizeNotes(raw) {
    const out = [];
    const seen = new Set();
    for (const n of Array.isArray(raw) ? raw : []) {
      if (out.length >= MAX_NOTES) break;
      if (!n || typeof n !== "object") continue;
      let id = typeof n.id === "string" ? n.id.slice(0, 40) : "";
      if (!id || seen.has(id)) id = makeId();
      seen.add(id);
      out.push({
        id,
        text: String(n.text == null ? "" : n.text).slice(0, MAX_TEXT),
        color: COLORS.includes(n.color) ? n.color : ""
      });
    }
    return out.length ? out : [blank("note-1")];
  }

  // Returns the id to show: the wanted one if it still exists, else the first note.
  function pickActive(notes, wantedId) {
    return notes.some(n => n.id === wantedId) ? wantedId : notes[0].id;
  }

  function setText(notes, id, text) {
    return notes.map(n => n.id === id ? Object.assign({}, n, { text: String(text).slice(0, MAX_TEXT) }) : n);
  }

  function setColor(notes, id, color) {
    return notes.map(n => n.id === id ? Object.assign({}, n, { color: COLORS.includes(color) ? color : "" }) : n);
  }

  // Adds an empty note at the end. Returns the same array when the limit is reached.
  function addNote(notes, id) {
    return notes.length >= MAX_NOTES ? notes : notes.concat([blank(id)]);
  }

  // Removes a note. The last one is emptied instead, so there is always something to type in.
  function removeNote(notes, id) {
    if (!notes.some(n => n.id === id)) return notes;
    if (notes.length === 1) return [blank(notes[0].id)];
    return notes.filter(n => n.id !== id);
  }

  // Which note to show after `id` is removed: the one that takes its place, else the one before.
  function nextActiveAfterRemove(notes, id) {
    const i = notes.findIndex(n => n.id === id);
    if (i < 0 || notes.length === 1) return notes[0].id;
    return (notes[i + 1] || notes[i - 1]).id;
  }

  // First line of text, for tooltips on the note switcher.
  function noteTitle(note) {
    const line = String(note && note.text || "").split(/\r?\n/).map(s => s.trim()).find(Boolean);
    if (!line) return "Empty note";
    return line.length > 28 ? line.slice(0, 27) + "…" : line;
  }

  // ---------- settings ----------
  function merge(saved) {
    const S = Object.assign(C.clone(DEFAULTS), saved && typeof saved === "object" ? saved : {});
    C.normalizeAppearance(S);
    if (!LAYOUT_WIDTH_REM[S.layout]) S.layout = DEFAULTS.layout;
    S.textSize = C.clamp(Math.round(C.num(Number(S.textSize), DEFAULTS.textSize)), 80, 160);
    S.rows = C.clamp(Math.round(C.num(Number(S.rows), DEFAULTS.rows)), 4, 20);
    S.notes = normalizeNotes(S.notes);
    S.activeId = pickActive(S.notes, S.activeId);
    return S;
  }

  // Everything except the saved notes and the last-viewed note: tells "settings changed"
  // from "the user typed", so typing never rebuilds the page.
  function settingsKey(S) {
    const copy = Object.assign({}, S);
    delete copy.notes;
    delete copy.notesRev;
    delete copy.activeId;
    return JSON.stringify(copy);
  }

  root.StickyNotesShared = {
    COLORS, MAX_NOTES, MAX_TEXT, LAYOUT_WIDTH_REM, DEFAULTS,
    makeId, blank, normalizeNotes, pickActive, setText, setColor, addNote, removeNote, nextActiveAfterRemove, noteTitle,
    merge, settingsKey
  };
  if (typeof module !== "undefined") module.exports = root.StickyNotesShared;
})(typeof window !== "undefined" ? window : globalThis);
