/* Stopwatch & Timer logic: settings, and pure state for one stopwatch and one
   countdown timer. No DOM and no timers in here, so it can be tested in Node. */
(function (root) {
  "use strict";
  const C = root.WidgetCommon || (typeof require !== "undefined" ? require("./common.js") : null);

  const LAYOUT_WIDTH_REM = { standard: 20, compact: 16 };
  const DEFAULT_PRESETS = "1, 3, 5, 10, 25";
  const MAX_PRESETS = 6;
  const MAX_LAPS = 99;
  const MINUTE = 60000;
  const DEFAULT_TIMER_MS = 5 * MINUTE;
  const MAX_TIMER_MS = (100 * 3600 - 1) * 1000;   // 99:59:59

  const DEFAULTS = Object.assign({}, C.APPEARANCE_DEFAULTS, {
    layout: "standard",          // standard | compact
    presets: DEFAULT_PRESETS,    // minutes, as typed; presetList() reads it
    sound: true
  });

  function merge(saved) {
    const S = Object.assign(C.clone(DEFAULTS), saved && typeof saved === "object" ? saved : {});
    C.normalizeAppearance(S);
    if (!LAYOUT_WIDTH_REM[S.layout]) S.layout = DEFAULTS.layout;
    // kept as typed, so the Customize box isn't rewritten under the user's cursor
    S.presets = typeof S.presets === "string" ? S.presets.slice(0, 60) : DEFAULT_PRESETS;
    S.sound = !!S.sound;
    return S;
  }

  // Everything except the saved stopwatch/timer state, used to tell "settings changed" from "state saved".
  function settingsKey(S) {
    const copy = Object.assign({}, S);
    delete copy.runtime;
    return JSON.stringify(copy);
  }

  // "1, 3 5" -> [1, 3, 5]: whole minutes up to 999, no repeats
  function presetList(S) {
    const read = (text) => {
      const out = [];
      for (const part of String(text).split(/[\s,;]+/)) {
        const n = /^\d+$/.test(part) ? Number(part) : 0;
        if (n >= 1 && n <= 999 && !out.includes(n) && out.length < MAX_PRESETS) out.push(n);
      }
      return out;
    };
    const list = read(S.presets);
    return list.length ? list : read(DEFAULT_PRESETS);
  }

  // ---------- state ----------
  // sw = { running, since (epoch ms of the current run), base (ms banked before it), laps: [total ms] }
  // tm = { running, endsAt (only while running), left (while not running), total, done }
  const freshStopwatch = () => ({ running: false, since: 0, base: 0, laps: [] });
  const freshTimer = (total) => ({ running: false, endsAt: 0, left: total, total, done: false });
  const freshRuntime = () => ({ tab: "stopwatch", sw: freshStopwatch(), tm: freshTimer(DEFAULT_TIMER_MS) });

  // ---------- stopwatch ----------
  const elapsed = (sw, now) => sw.base + (sw.running ? Math.max(0, now - sw.since) : 0);

  function swStart(sw, now) {
    return sw.running ? sw : Object.assign({}, sw, { running: true, since: now });
  }
  function swPause(sw, now) {
    return sw.running ? Object.assign({}, sw, { running: false, base: elapsed(sw, now), since: 0 }) : sw;
  }
  const canLap = (sw) => sw.running && sw.laps.length < MAX_LAPS;
  function swLap(sw, now) {
    return canLap(sw) ? Object.assign({}, sw, { laps: sw.laps.concat(elapsed(sw, now)) }) : sw;
  }

  // Laps newest first, with their split time; "best" and "worst" once there are two to compare.
  function lapRows(sw) {
    const splits = sw.laps.map((t, i) => t - (i ? sw.laps[i - 1] : 0));
    const best = Math.min(...splits), worst = Math.max(...splits);
    return splits.map((split, i) => ({
      n: i + 1, split, total: sw.laps[i],
      mark: splits.length < 2 || best === worst ? "" : split === best ? "best" : split === worst ? "worst" : ""
    })).reverse();
  }

  // ---------- timer ----------
  const remaining = (tm, now) => tm.running ? Math.max(0, tm.endsAt - now) : tm.left;
  // untouched: set to its full length and never started
  const untouched = (tm) => !tm.running && tm.left === tm.total;

  function tmStart(tm, now) {
    if (tm.running) return tm;
    const left = tm.left > 0 ? tm.left : tm.total;
    return Object.assign({}, tm, { running: true, endsAt: now + left, left, done: false });
  }
  function tmPause(tm, now) {
    return tm.running ? Object.assign({}, tm, { running: false, left: remaining(tm, now), endsAt: 0 }) : tm;
  }
  const tmReset = (tm) => freshTimer(tm.total);
  const tmSet = (ms) => freshTimer(C.clamp(ms, MINUTE, MAX_TIMER_MS));

  // -1 / +1 / +5 minutes, also while running. On an untouched timer this changes its length;
  // otherwise the length only grows as far as needed, so the progress bar stays truthful.
  function tmAdjust(tm, deltaMs, now) {
    const current = remaining(tm, now);
    if (deltaMs < 0 && current <= MINUTE) return tm;
    const left = C.clamp(current + deltaMs, MINUTE, MAX_TIMER_MS);
    if (untouched(tm)) return freshTimer(left);
    return Object.assign({}, tm, {
      left,
      endsAt: tm.running ? now + left : 0,
      total: Math.min(MAX_TIMER_MS, Math.max(left, tm.total + deltaMs)),
      done: false
    });
  }

  // The countdown reached zero: back to full length, flagged until the next action.
  const tmFinish = (tm) => Object.assign(freshTimer(tm.total), { done: true });
  const isOver = (tm, now) => tm.running && remaining(tm, now) <= 0;

  // Turn whatever was saved on disk into a usable runtime.
  function normalizeRuntime(saved, now) {
    const rt = freshRuntime();
    if (!saved || typeof saved !== "object") return rt;
    if (saved.tab === "timer") rt.tab = "timer";

    const s = saved.sw;
    if (s && typeof s === "object") {
      const laps = [];
      for (const t of Array.isArray(s.laps) ? s.laps.slice(0, MAX_LAPS) : []) {
        if (C.num(t, -1) >= (laps[laps.length - 1] || 0)) laps.push(t);
      }
      const running = !!s.running && C.num(s.since, 0) > 0;
      rt.sw = { running, since: running ? s.since : 0, base: Math.max(0, C.num(s.base, 0)), laps };
    }

    const t = saved.tm;
    if (t && typeof t === "object") {
      const total = C.clamp(C.num(t.total, DEFAULT_TIMER_MS), 1000, MAX_TIMER_MS);
      const tm = {
        running: !!t.running, endsAt: C.num(t.endsAt, 0),
        left: C.clamp(C.num(t.left, total), 0, total), total, done: !!t.done
      };
      // it ran out while the widget was closed: reset quietly, no late alert
      rt.tm = (tm.running && tm.endsAt <= now) || (!tm.running && tm.left <= 0) ? freshTimer(total) : tm;
      if (!rt.tm.running) rt.tm.endsAt = 0;
    }
    return rt;
  }

  // ---------- formatting ----------
  const pad = (n) => String(n).padStart(2, "0");
  function clockText(totalSec) {
    const h = Math.floor(totalSec / 3600), m = Math.floor(totalSec / 60) % 60;
    return (h ? h + ":" : "") + pad(m) + ":" + pad(totalSec % 60);
  }
  // The stopwatch counts whole seconds passed; hundredths are shown separately.
  const formatElapsed = (ms) => clockText(Math.floor(Math.max(0, ms) / 1000));
  const hundredths = (ms) => pad(Math.floor(Math.max(0, ms) % 1000 / 10));
  const formatLap = (ms) => formatElapsed(ms) + "." + hundredths(ms);
  // The timer rounds up, so it reads 05:00 until the first full second passes.
  const formatRemaining = (ms) => clockText(Math.ceil(Math.max(0, ms) / 1000));

  function presetLabel(min) {
    return min >= 60 && min % 60 === 0 ? min / 60 + " h" : min + " min";
  }

  // Font size for the big readout; `small` leaves room for the hundredths.
  function timeSizeRem(S, text, small) {
    const colons = text.split(":").length - 1;
    return C.timeSizeRem(S, LAYOUT_WIDTH_REM[S.layout], text.length - colons, colons, small ? .95 : 0);
  }

  root.StopwatchShared = {
    LAYOUT_WIDTH_REM, DEFAULTS, MAX_LAPS, MINUTE,
    merge, settingsKey, presetList, freshRuntime, normalizeRuntime,
    elapsed, swStart, swPause, swLap, canLap, freshStopwatch, lapRows,
    remaining, untouched, tmStart, tmPause, tmReset, tmSet, tmAdjust, tmFinish, isOver,
    formatElapsed, hundredths, formatLap, formatRemaining, presetLabel, timeSizeRem
  };
  if (typeof module !== "undefined") module.exports = root.StopwatchShared;
})(typeof window !== "undefined" ? window : globalThis);
