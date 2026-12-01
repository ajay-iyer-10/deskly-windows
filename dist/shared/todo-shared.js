/* To-Do logic: settings, task list helpers. Pure functions (no DOM), tested in Node. */
(function (root) {
  "use strict";
  const C = root.WidgetCommon || (typeof require !== "undefined" ? require("./common.js") : null);

  const MAX_TASKS = 50;
  const MAX_TEXT = 140;
  const LAYOUT_WIDTH_REM = { compact: 15, standard: 19 };
  const CLEAR_AFTER_MS = { off: 0, "1h": 3600e3, "1d": 86400e3, "7d": 7 * 86400e3 };

  const DEFAULTS = Object.assign({}, C.APPEARANCE_DEFAULTS, {
    layout: "standard",     // compact | standard
    hideCompleted: false,   // hide ticked tasks from the list (the counter still counts them)
    clearAfter: "off",      // off | 1h | 1d | 7d: remove ticked tasks this long after they were ticked
    rows: 6,                // visible tasks before the list scrolls, 3-12
    tasks: []               // user content: kept by "Reset to defaults"
  });

  // ---------- tasks ----------
  // only "make a fresh id" style helpers read the clock
  function makeId() { return "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  const cleanText = (s) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, MAX_TEXT);

  // Repairs whatever is on disk: array of {id, text, done, doneAt}, unique ids, no empty tasks, capped.
  function normalizeTasks(raw) {
    const out = [];
    const seen = new Set();
    for (const t of Array.isArray(raw) ? raw : []) {
      if (out.length >= MAX_TASKS) break;
      if (!t || typeof t !== "object") continue;
      const text = cleanText(t.text);
      if (!text) continue;
      let id = typeof t.id === "string" ? t.id.slice(0, 40) : "";
      if (!id || seen.has(id)) id = makeId();
      seen.add(id);
      const done = t.done === true;
      out.push({ id, text, done, doneAt: done ? Math.max(0, C.num(Number(t.doneAt), 0)) : 0 });
    }
    return out;
  }

  // Adds a task at the end. Returns the same array when the text is empty or the limit is reached.
  function addTask(tasks, text, id) {
    const clean = cleanText(text);
    if (!clean || tasks.length >= MAX_TASKS) return tasks;
    return tasks.concat([{ id: id || makeId(), text: clean, done: false, doneAt: 0 }]);
  }

  // `now` is when it was ticked; autoclear counts from it. Unticking resets it.
  function toggleTask(tasks, id, now) {
    return tasks.map(t => t.id !== id ? t : { id: t.id, text: t.text, done: !t.done, doneAt: t.done ? 0 : now });
  }

  function removeTask(tasks, id) {
    return tasks.some(t => t.id === id) ? tasks.filter(t => t.id !== id) : tasks;
  }

  const removeDone = (tasks) => tasks.some(t => t.done) ? tasks.filter(t => !t.done) : tasks;

  const isVisible = (t, hideCompleted) => !(hideCompleted && t.done);

  // Moves a task one place up (-1) or down (+1) among the tasks that are on screen,
  // so a hidden ticked task never makes a button look like it does nothing.
  function moveTask(tasks, id, dir, hideCompleted) {
    const i = tasks.findIndex(t => t.id === id);
    if (i < 0 || (dir !== -1 && dir !== 1)) return tasks;
    let j = i + dir;
    while (j >= 0 && j < tasks.length && !isVisible(tasks[j], hideCompleted)) j += dir;
    if (j < 0 || j >= tasks.length) return tasks;
    const out = tasks.slice();
    out[i] = tasks[j];
    out[j] = tasks[i];
    return out;
  }

  // Drops ticked tasks older than the "clear after" setting. Same array back when nothing changes.
  function clearExpired(tasks, now, clearAfter) {
    const ms = CLEAR_AFTER_MS[clearAfter];
    if (!ms) return tasks;
    const keep = tasks.filter(t => !(t.done && t.doneAt && now - t.doneAt >= ms));
    return keep.length === tasks.length ? tasks : keep;
  }

  const visibleTasks = (tasks, hideCompleted) => tasks.filter(t => isVisible(t, hideCompleted));

  function counts(tasks) {
    return { done: tasks.filter(t => t.done).length, total: tasks.length };
  }

  // "2 of 5 done", "All done", "Nothing to do"
  function summary(tasks) {
    const { done, total } = counts(tasks);
    if (!total) return "Nothing to do";
    return done === total ? "All done" : done + " of " + total + " done";
  }

  // ---------- settings ----------
  function merge(saved) {
    const S = Object.assign(C.clone(DEFAULTS), saved && typeof saved === "object" ? saved : {});
    C.normalizeAppearance(S);
    if (!LAYOUT_WIDTH_REM[S.layout]) S.layout = DEFAULTS.layout;
    S.hideCompleted = !!S.hideCompleted;
    if (!Object.prototype.hasOwnProperty.call(CLEAR_AFTER_MS, S.clearAfter)) S.clearAfter = DEFAULTS.clearAfter;
    S.rows = C.clamp(Math.round(C.num(Number(S.rows), DEFAULTS.rows)), 3, 12);
    S.tasks = normalizeTasks(S.tasks);
    return S;
  }

  // Everything except the saved tasks: tells "settings changed" from "a task changed",
  // so ticking or adding a task never rebuilds the page.
  function settingsKey(S) {
    const copy = Object.assign({}, S);
    delete copy.tasks;
    delete copy.tasksRev;
    return JSON.stringify(copy);
  }

  root.TodoShared = {
    MAX_TASKS, MAX_TEXT, LAYOUT_WIDTH_REM, CLEAR_AFTER_MS, DEFAULTS,
    makeId, normalizeTasks, addTask, toggleTask, removeTask, removeDone, moveTask, clearExpired, visibleTasks, counts, summary,
    merge, settingsKey
  };
  if (typeof module !== "undefined") module.exports = root.TodoShared;
})(typeof window !== "undefined" ? window : globalThis);
