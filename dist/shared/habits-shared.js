/* Habit Tracker logic: settings, habits, streaks and the heatmap grid. Pure functions (no DOM), tested in Node.
   Days are local calendar days written "YYYY-MM-DD"; day math is done in UTC so daylight saving never shifts one. */
(function (root) {
  "use strict";
  const C = root.WidgetCommon || (typeof require !== "undefined" ? require("./common.js") : null);

  const MAX_HABITS = 10;
  const MAX_NAME = 40;
  const MAX_DAYS = 800;        // history kept per habit
  const DAY_MS = 86400e3;
  const LAYOUT_WIDTH_REM = { compact: 19, standard: 21, full: 30 };
  const AUTO_WEEKS = { standard: 16, full: 26 };
  const HISTORY = [0, 13, 26]; // weeks in the heatmap; 0 = depends on the layout
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  const DEFAULTS = Object.assign({}, C.APPEARANCE_DEFAULTS, {
    layout: "full",     // compact | standard | full (full has the add box)
    history: 0,         // one of HISTORY
    habits: []          // user content: kept by "Reset to defaults"
  });

  // ---------- days ----------
  const pad = (n) => String(n).padStart(2, "0");
  const dayKey = (now) => { const d = new Date(now); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
  const toUtc = (day) => Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10));
  const addDays = (day, n) => new Date(toUtc(day) + n * DAY_MS).toISOString().slice(0, 10);
  const isDay = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && addDays(s, 0) === s;
  const weekday = (day) => (new Date(toUtc(day)).getUTCDay() + 6) % 7;   // Monday = 0

  // ---------- habits ----------
  // only "make a fresh id" style helpers read the clock
  function makeId() { return "h" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  const cleanName = (s) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, MAX_NAME);

  // Repairs whatever is on disk: array of {id, name, since, done[]}, unique ids, sorted unique days, capped.
  function normalizeHabits(raw) {
    const out = [];
    const seen = new Set();
    for (const h of Array.isArray(raw) ? raw : []) {
      if (out.length >= MAX_HABITS) break;
      if (!h || typeof h !== "object") continue;
      const name = cleanName(h.name);
      if (!name) continue;
      let id = typeof h.id === "string" ? h.id.slice(0, 40) : "";
      if (!id || seen.has(id)) id = makeId();
      seen.add(id);
      const done = Array.from(new Set((Array.isArray(h.done) ? h.done : []).filter(isDay))).sort().slice(-MAX_DAYS);
      out.push({ id, name, since: isDay(h.since) ? h.since : (done[0] || ""), done });
    }
    return out;
  }

  // Adds a habit at the end. Returns the same array when the name is empty or the limit is reached.
  function addHabit(habits, name, today, id) {
    const clean = cleanName(name);
    if (!clean || habits.length >= MAX_HABITS) return habits;
    return habits.concat([{ id: id || makeId(), name: clean, since: today, done: [] }]);
  }

  // Same array back when the new name is empty or unchanged, so a blank box keeps the old name.
  function renameHabit(habits, id, name) {
    const clean = cleanName(name);
    if (!clean || !habits.some(h => h.id === id && h.name !== clean)) return habits;
    return habits.map(h => h.id === id ? { id: h.id, name: clean, since: h.since, done: h.done } : h);
  }

  function removeHabit(habits, id) {
    return habits.some(h => h.id === id) ? habits.filter(h => h.id !== id) : habits;
  }

  const isDone = (habit, day) => habit.done.includes(day);

  // Ticks or unticks `today`. Only today can be changed, so there is no way to pass another day from the page.
  function toggleToday(habits, id, today) {
    return habits.map(h => {
      if (h.id !== id) return h;
      const done = isDone(h, today) ? h.done.filter(d => d !== today) : h.done.concat(today).sort().slice(-MAX_DAYS);
      return { id: h.id, name: h.name, since: h.since, done };
    });
  }

  // Days in a row up to today. An unticked today doesn't break the streak until the day is over.
  function streak(habit, today) {
    const days = new Set(habit.done);
    let day = days.has(today) ? today : addDays(today, -1);
    let n = 0;
    while (days.has(day)) { n++; day = addDays(day, -1); }
    return n;
  }

  // How a day went: across all habits, or for one. A habit only counts from the day it was added,
  // so adding a new one doesn't fade the past. level 0-4 picks the heatmap shade.
  function dayStats(habits, day, id) {
    const pool = habits.filter(h => (id ? h.id === id : true) && (isDone(h, day) || (h.since && h.since <= day)));
    const done = pool.filter(h => isDone(h, day)).length;
    const total = pool.length;
    const level = !done ? 0 : id ? 3 : Math.ceil(done / total * 4);
    return { done, total, level };
  }

  // ---------- heatmap ----------
  const weeksShown = (S) => S.history || AUTO_WEEKS[S.layout] || AUTO_WEEKS.standard;

  // Columns of Monday-to-Sunday weeks ending with this week: [{ month, days: [day | null] }].
  // `month` labels the column where a month starts; days after today are null.
  function heatmapWeeks(today, weeks) {
    const monday = addDays(today, -weekday(today));
    const out = [];
    let last = "";
    for (let w = weeks - 1; w >= 0; w--) {
      const start = addDays(monday, -7 * w);
      const month = MONTHS[+start.slice(5, 7) - 1];
      // no label in the last two columns, where it would run past the grid
      out.push({
        month: month !== last && w > 1 ? month : "",
        days: [0, 1, 2, 3, 4, 5, 6].map(i => { const d = addDays(start, i); return d > today ? null : d; })
      });
      last = month;
    }
    return out;
  }

  const lastDays = (today, n) => Array.from({ length: n }, (_, i) => addDays(today, i - n + 1));

  // "Fri, 1 Jan: 3 of 4 done"
  function describeDay(habits, day, id) {
    const names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const label = names[weekday(day)] + ", " + +day.slice(8, 10) + " " + MONTHS[+day.slice(5, 7) - 1];
    const { done, total } = dayStats(habits, day, id);
    if (!total) return label + ": nothing tracked";
    return label + ": " + (id ? (done ? "done" : "not done") : done + " of " + total + " done");
  }

  // ---------- settings ----------
  function merge(saved) {
    const S = Object.assign(C.clone(DEFAULTS), saved && typeof saved === "object" ? saved : {});
    C.normalizeAppearance(S);
    if (!LAYOUT_WIDTH_REM[S.layout]) S.layout = DEFAULTS.layout;
    if (!HISTORY.includes(S.history)) S.history = DEFAULTS.history;
    S.habits = normalizeHabits(S.habits);
    return S;
  }

  // Everything except the saved habits: tells "settings changed" from "a habit changed".
  function settingsKey(S) {
    const copy = Object.assign({}, S);
    delete copy.habits;
    delete copy.habitsRev;
    return JSON.stringify(copy);
  }

  root.HabitsShared = {
    MAX_HABITS, MAX_NAME, MAX_DAYS, LAYOUT_WIDTH_REM, DEFAULTS,
    dayKey, addDays, isDay, weekday, makeId, normalizeHabits, addHabit, renameHabit, removeHabit, isDone, toggleToday,
    streak, dayStats, weeksShown, heatmapWeeks, lastDays, describeDay, merge, settingsKey
  };
  if (typeof module !== "undefined") module.exports = root.HabitsShared;
})(typeof window !== "undefined" ? window : globalThis);
