/* Countdown logic: settings, the target time and what is left until it.
   Pure functions (no DOM), tested in Node. */
(function (root) {
  "use strict";
  const C = root.WidgetCommon || (typeof require !== "undefined" ? require("./common.js") : null);

  const LAYOUT_WIDTH_REM = { compact: 15, standard: 19 };
  const UNITS = ["days", "dhm", "dhms"];
  const MAX_LABEL = 60;
  const NOTIFY_WINDOW_MS = 3600e3;    // a countdown that ended longer ago than this stays quiet

  const DEFAULTS = Object.assign({}, C.APPEARANCE_DEFAULTS, {
    layout: "standard",     // compact | standard
    label: "",              // user content: kept by "Reset to defaults"
    target: "",             // "YYYY-MM-DDTHH:MM" in the PC's local time; user content too
    units: "dhm",           // days | dhm | dhms
    showDate: true,         // the target date under the countdown (standard layout)
    hour12: false,
    alert: true,            // tell the Notch when the time is reached
    notified: ""            // the target already announced, so a restart doesn't repeat it
  });

  // ---------- the target ----------
  // "2027-03-12T18:00" -> epoch ms in local time, or null if it isn't a real date.
  function parseTarget(str) {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(String(str || ""));
    if (!m) return null;
    const [y, mo, d, h, mi] = m.slice(1).map(Number);
    if (y < 1970 || h > 23 || mi > 59) return null;
    const date = new Date(y, mo - 1, d, h, mi);
    // the Date constructor rolls 31 April over into May
    return date.getMonth() === mo - 1 && date.getDate() === d ? date.getTime() : null;
  }

  // calendar days between two moments, counted in UTC so daylight saving never shifts it
  function daysBetween(from, to) {
    const day = (ms) => { const d = new Date(ms); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
    return Math.round((day(to) - day(from)) / 86400e3);
  }

  const unit = (n, one) => ({ n, label: n === 1 ? one : one + "s" });

  // What to show at `now`: { state: "unset" | "counting" | "today" | "done", parts: [{n, label}] }.
  // "today" is the days-only countdown on the day itself. Partial units round up,
  // so the display never reads zero while there is still time left.
  function view(S, now) {
    const at = parseTarget(S.target);
    if (at === null) return { state: "unset", parts: [] };
    if (now >= at) return { state: "done", parts: [] };
    if (S.units === "days") {
      const days = daysBetween(now, at);
      return days ? { state: "counting", parts: [unit(days, "Day")] } : { state: "today", parts: [] };
    }
    const withSec = S.units === "dhms";
    const step = withSec ? 1000 : 60000;
    let sec = Math.ceil((at - now) / step) * step / 1000;
    const days = Math.floor(sec / 86400); sec -= days * 86400;
    const hours = Math.floor(sec / 3600); sec -= hours * 3600;
    const mins = Math.floor(sec / 60); sec -= mins * 60;
    const parts = [unit(days, "Day"), unit(hours, "Hour"), { n: mins, label: "Min" }];
    if (withSec) parts.push({ n: sec, label: "Sec" });
    return { state: "counting", parts };
  }

  // "Fri, 12 Mar 2027 · 18:00"
  function targetText(S) {
    const at = parseTarget(S.target);
    if (at === null) return "";
    const d = new Date(at);
    const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getDay()];
    const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()];
    const h = d.getHours(), mm = String(d.getMinutes()).padStart(2, "0");
    const time = S.hour12 ? (h % 12 || 12) + ":" + mm + (h < 12 ? " AM" : " PM") : String(h).padStart(2, "0") + ":" + mm;
    return day + ", " + d.getDate() + " " + month + " " + d.getFullYear() + " · " + time;
  }

  const title = (S) => S.label.trim() || "Countdown";

  // true once, when the target has just been reached
  function shouldNotify(S, now) {
    const at = parseTarget(S.target);
    return S.alert && at !== null && S.notified !== S.target && now >= at && now - at < NOTIFY_WINDOW_MS;
  }

  // ---------- settings ----------
  function merge(saved) {
    const S = Object.assign(C.clone(DEFAULTS), saved && typeof saved === "object" ? saved : {});
    C.normalizeAppearance(S);
    if (!LAYOUT_WIDTH_REM[S.layout]) S.layout = DEFAULTS.layout;
    // not trimmed: the Customize box saves as you type, spaces included
    S.label = typeof S.label === "string" ? S.label.slice(0, MAX_LABEL) : "";
    if (parseTarget(S.target) === null) S.target = "";
    if (!UNITS.includes(S.units)) S.units = DEFAULTS.units;
    S.showDate = !!S.showDate;
    S.hour12 = !!S.hour12;
    S.alert = !!S.alert;
    S.notified = typeof S.notified === "string" ? S.notified.slice(0, 16) : "";
    return S;
  }

  // Everything except the "already announced" marker, so saving it never rebuilds the page.
  function settingsKey(S) {
    const copy = Object.assign({}, S);
    delete copy.notified;
    return JSON.stringify(copy);
  }

  root.CountdownShared = {
    LAYOUT_WIDTH_REM, UNITS, MAX_LABEL, NOTIFY_WINDOW_MS, DEFAULTS,
    parseTarget, daysBetween, view, targetText, title, shouldNotify, merge, settingsKey
  };
  if (typeof module !== "undefined") module.exports = root.CountdownShared;
})(typeof window !== "undefined" ? window : globalThis);
