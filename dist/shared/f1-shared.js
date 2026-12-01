/* F1 Next Race logic: settings, Jolpica schedule parsing, picking the next race,
   countdown and formatting, caching rules. No DOM and no network calls in here
   (the widget page does the fetching), so everything is testable in Node.
   Data: Jolpica F1 API (api.jolpi.ca, the Ergast-compatible schedule; no key needed). */
(function (root) {
  "use strict";
  const C = root.WidgetCommon || (typeof require !== "undefined" ? require("./common.js") : null);

  const API = "https://api.jolpi.ca/ergast/f1/";
  const LAYOUT_WIDTH_REM = { compact: 16, standard: 20, full: 22 };
  const RACE_MS = 2 * 3600e3;          // a race counts as "under way" for this long after the start
  const UPCOMING_SHOWN = 3;            // "Then" list in the full layout
  const MAX_RACES = 30;

  const DEFAULTS = Object.assign({}, C.APPEARANCE_DEFAULTS, {
    layout: "standard",       // compact | standard | full
    countdown: "race",        // race | next: count down to the race, or to the next session of the weekend
    hour12: false,
    refreshMin: 360           // never fetch more often than this; the schedule rarely changes
  });

  // ---------- settings ----------
  function merge(saved) {
    const S = Object.assign(C.clone(DEFAULTS), saved && typeof saved === "object" ? saved : {});
    C.normalizeAppearance(S);
    if (!Object.prototype.hasOwnProperty.call(LAYOUT_WIDTH_REM, S.layout)) S.layout = DEFAULTS.layout;
    if (S.countdown !== "race" && S.countdown !== "next") S.countdown = DEFAULTS.countdown;
    S.hour12 = !!S.hour12;
    S.refreshMin = C.clamp(Math.round(C.num(Number(S.refreshMin), 360)), 60, 1440);
    return S;
  }

  // Everything except the cached schedule: tells "settings changed" from "cache was saved".
  function settingsKey(S) {
    const copy = Object.assign({}, S);
    delete copy.cache;
    return JSON.stringify(copy);
  }
  const fetchKey = (S) => String(S.refreshMin);

  // ---------- requests ----------
  // season: "current" or a year such as 2027
  function buildScheduleUrl(season) {
    const s = season === "current" ? "current" : String(Math.round(Number(season)));
    return API + s + ".json?limit=100";
  }

  // ---------- response ----------
  const SESSIONS = [
    ["FirstPractice", "Practice 1"], ["SecondPractice", "Practice 2"], ["ThirdPractice", "Practice 3"],
    ["SprintQualifying", "Sprint qualifying"], ["SprintShootout", "Sprint qualifying"],
    ["Sprint", "Sprint"], ["Qualifying", "Qualifying"]
  ];
  const str = (v, n) => (typeof v === "string" ? v.slice(0, n).trim() : "");

  // { date: "2026-03-08", time: "04:00:00Z" } -> epoch ms. Older seasons have no time.
  function stamp(o) {
    if (!o || typeof o.date !== "string") return null;
    const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(o.date);
    if (!d) return null;
    const t = typeof o.time === "string" ? /^(\d{2}):(\d{2})(?::(\d{2}))?Z?$/.exec(o.time) : null;
    const ms = Date.UTC(+d[1], +d[2] - 1, +d[3], t ? +t[1] : 0, t ? +t[2] : 0, t ? +(t[3] || 0) : 0);
    return Number.isFinite(ms) ? { ms, timeKnown: !!t } : null;
  }

  // Reduce the season schedule to the races the widget shows (small enough to keep in the saved state).
  function parseSchedule(json) {
    const table = json && json.MRData && json.MRData.RaceTable;
    if (!table || !Array.isArray(table.Races)) throw new Error("Unexpected schedule response");
    const races = [];
    for (const r of table.Races) {
      if (!r || typeof r !== "object") continue;
      const name = str(r.raceName, 80);
      const when = stamp(r);
      if (!name || !when) continue;
      const circuit = r.Circuit || {}, loc = circuit.Location || {};
      const sessions = [];
      for (const [key, label] of SESSIONS) {
        const s = stamp(r[key]);
        if (s && s.timeKnown) sessions.push({ label, start: s.ms });
      }
      if (when.timeKnown) sessions.push({ label: "Race", start: when.ms });
      sessions.sort((a, b) => a.start - b.start);
      races.push({
        season: Math.round(C.num(Number(r.season), 0)),
        round: Math.round(C.num(Number(r.round), 0)),
        name, circuit: str(circuit.circuitName, 80), locality: str(loc.locality, 60), country: str(loc.country, 60),
        start: when.ms, timeKnown: when.timeKnown, sessions
      });
    }
    return { season: Math.round(C.num(Number(table.season), 0)), races };
  }

  // ---------- choosing the race ----------
  // A race is over RACE_MS after it starts; one with no start time lasts until the end of its day.
  const raceEnd = (r) => r.start + (r.timeKnown ? RACE_MS : 86400e3);

  // Races that haven't finished yet, in order.
  function upcomingRaces(races, now) {
    return (Array.isArray(races) ? races : []).filter(r => raceEnd(r) > now).sort((a, b) => a.start - b.start);
  }

  // What to put in the cache after a fetch: races still to come, from all the seasons fetched, capped.
  function keepRaces(parsedList, now) {
    const all = [];
    for (const p of parsedList) all.push(...p.races);
    return upcomingRaces(all, now).slice(0, MAX_RACES);
  }

  const isLive = (race, now) => now >= race.start && now < race.start + RACE_MS;

  function nextRace(races, now) {
    return upcomingRaces(races, now)[0] || null;
  }

  // The thing being counted down to: the race, or the next session of the weekend.
  function countdownTarget(race, now, mode) {
    if (!race) return null;
    if (mode === "next") {
      const s = race.sessions.find(x => x.start > now);
      if (s) return { label: s.label, at: s.start };
    }
    if (race.start > now) return { label: "Race", at: race.start };
    return null;
  }

  // ---------- countdown ----------
  function countdownParts(ms) {
    const total = Number.isFinite(ms) ? Math.max(0, Math.floor(ms / 60000)) : 0;
    return { days: Math.floor(total / 1440), hours: Math.floor(total / 60) % 24, mins: total % 60 };
  }
  const pad2 = (n) => String(n).padStart(2, "0");

  // ---------- formatting (local time) ----------
  const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const dayStart = (ms) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };

  function timeLabel(ms, hour12) {
    const d = new Date(ms), hh = d.getHours(), mm = pad2(d.getMinutes());
    return hour12 ? ((hh % 12) || 12) + ":" + mm + " " + (hh < 12 ? "AM" : "PM") : pad2(hh) + ":" + mm;
  }
  // "Today", "Tomorrow", then "Sat 14 Mar"
  function dayLabel(ms, now) {
    const diff = Math.round((dayStart(ms) - dayStart(now)) / 86400e3);
    if (diff === 0) return "Today";
    if (diff === 1) return "Tomorrow";
    const d = new Date(ms);
    return DAY_NAMES[d.getDay()] + " " + d.getDate() + " " + MONTHS[d.getMonth()];
  }
  const dateLabel = (ms) => { const d = new Date(ms); return d.getDate() + " " + MONTHS[d.getMonth()]; };

  function ageText(ms) {
    const m = Math.floor(ms / 60000);
    if (m < 1) return "just now";
    if (m < 60) return m + " min ago";
    const h = Math.floor(m / 60);
    return h < 24 ? h + " h ago" : Math.floor(h / 24) + " d ago";
  }

  const placeText = (r) => [r.locality, r.country].filter(Boolean).join(", ");

  // ---------- caching / retry rules ----------
  const isFresh = (cache, refreshMin, now) => !!cache && now - cache.fetchedAt < refreshMin * 60000;

  // after n consecutive failures: 1 min, 2 min, 5 min, then 10 min; never slower than the normal refresh
  function retryDelayMs(failures, refreshMin) {
    const steps = [60000, 120000, 300000, 600000];
    return Math.min(steps[Math.min(failures, steps.length) - 1] || 60000, refreshMin * 60000);
  }

  // The saved cache comes from disk: repair it or drop it.
  function normalizeCache(c) {
    if (!c || typeof c !== "object" || !Number.isFinite(c.fetchedAt) || !Array.isArray(c.races)) return null;
    const races = c.races.filter(r => r && typeof r.name === "string" && Number.isFinite(r.start) && Array.isArray(r.sessions)).slice(0, MAX_RACES);
    return { fetchedAt: c.fetchedAt, season: Math.round(C.num(Number(c.season), 0)), races };
  }

  root.F1Shared = {
    LAYOUT_WIDTH_REM, UPCOMING_SHOWN, RACE_MS, DEFAULTS,
    merge, settingsKey, fetchKey, buildScheduleUrl, parseSchedule,
    upcomingRaces, keepRaces, isLive, nextRace, countdownTarget, countdownParts,
    timeLabel, dayLabel, dateLabel, ageText, placeText, pad2,
    isFresh, retryDelayMs, normalizeCache
  };
  if (typeof module !== "undefined") module.exports = root.F1Shared;
})(typeof window !== "undefined" ? window : globalThis);
