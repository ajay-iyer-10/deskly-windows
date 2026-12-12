/* Cricket Scores logic: settings, ESPN request URLs and response parsing, choosing which
   matches to show, what to fetch next, wicket / result alerts and formatting. No DOM and
   no network calls in here (the widget page does the fetching), so everything is testable
   in Node.
   Data: ESPN's public JSON feed (site.web.api.espn.com). It is not an official, documented
   API, so it can change without notice. Only the user's favourite teams and series are
   fetched: the feed gives one team's or one series' matches a month at a time. */
(function (root) {
  "use strict";
  const C = root.WidgetCommon || (typeof require !== "undefined" ? require("./common.js") : null);

  const FEED = "https://site.web.api.espn.com/apis/v2/scoreboard/header?sport=cricket";
  const SEARCH = "https://site.web.api.espn.com/apis/common/v3/search";
  const LAYOUT_WIDTH_REM = { compact: 17, full: 23 };
  const MIN = 60e3, HOUR = 3600e3, DAY = 86400e3;

  const MAX_FAVS = 8;                  // per list (teams, series)
  const MAX_RESULTS_SHOWN = 12;
  const UPCOMING_SHOWN = 3;
  const BACK_DAYS = 21, AHEAD_DAYS = 45;   // how far around today matches are kept
  const FUTURE_MONTH_MS = 6 * HOUR;    // a month still to come is re-checked this rarely
  const PAST_MONTH_MS = 6 * HOUR;      // a finished month gets one more look, once it is well over
  const FAILED_MS = 10 * MIN;          // a request that failed on its own waits this long
  const RECHECK_MS = 5 * MIN;          // a match that left the live list refetches its month at most this often
  const LIVE_MS = 20e3;                // live scores are checked this often while a favourite plays
  const BREAK_MS = 2 * MIN;              // and this often while play is stopped
  const ALERT_GAP_MS = 20 * MIN;       // no alerts when the previous data is older than this (e.g. after a restart)
  const MAX_CACHE = 300;
  const MAX_BALL_NOTES = 6;            // the newest this many, so the Notch is not buried
  const PLAY = "https://site.web.api.espn.com/apis/site/v2/sports/cricket/";

  // One-click picks, so favourites can be added even when ESPN's team search is down.
  const TEAMS = [
    ["6", "India"], ["1812", "India Women"], ["2", "Australia"], ["238", "Australia Women"],
    ["1", "England"], ["975", "England Women"], ["5", "New Zealand"], ["2563", "New Zealand Women"],
    ["3", "South Africa"], ["3328", "South Africa Women"], ["7", "Pakistan"], ["2971", "Pakistan Women"],
    ["8", "Sri Lanka"], ["4", "West Indies"], ["25", "Bangladesh"], ["40", "Afghanistan"], ["9", "Zimbabwe"], ["29", "Ireland"],
    ["335974", "Chennai Super Kings"], ["335975", "Delhi Capitals"], ["1298769", "Gujarat Titans"],
    ["335971", "Kolkata Knight Riders"], ["1298768", "Lucknow Super Giants"], ["335978", "Mumbai Indians"],
    ["335973", "Punjab Kings"], ["335977", "Rajasthan Royals"], ["335970", "Royal Challengers Bengaluru"],
    ["628333", "Sunrisers Hyderabad"]
  ].map(([id, name]) => ({ id, name }));

  // Leagues that keep their id from season to season. Tours and cups are picked from the current list.
  const SERIES = [
    { id: "8048", name: "Indian Premier League" }, { id: "8044", name: "Big Bash League" }, { id: "20921", name: "International League T20" }
  ];

  const DEFAULTS = Object.assign({}, C.APPEARANCE_DEFAULTS, {
    layout: "full",            // compact | full
    favTeams: [],              // [{ id, name }]
    favSeries: [],             // [{ id, name }]
    fmtTest: true,
    fmtOdi: true,
    fmtT20: true,
    hour12: false,
    refreshMin: 30,            // how often this month's matches are re-checked
    liveUpdates: true,         // poll for scores while a favourite is playing
    alerts: true,              // alerts in the Notch
    alertWickets: true,
    alertMilestones: true,     // team totals and batters passing 50, 100, ...
    alertStart: false,
    alertBreak: false,
    alertResult: false
  });
  const TOGGLES = ["fmtTest", "fmtOdi", "fmtT20", "hour12", "liveUpdates", "alerts", "alertWickets", "alertMilestones", "alertStart", "alertBreak", "alertResult"];

  // ---------- settings ----------
  const str = (v, n) => (typeof v === "string" ? v.slice(0, n).trim() : "");
  const idOk = (s) => /^\d{1,9}$/.test(s);

  function cleanFavs(list) {
    const out = [], seen = new Set();
    for (const f of Array.isArray(list) ? list : []) {
      if (!f || typeof f !== "object") continue;
      const id = String(f.id == null ? "" : f.id), name = str(f.name, 80);
      if (!idOk(id) || !name || seen.has(id)) continue;
      seen.add(id);
      out.push({ id, name });
      if (out.length >= MAX_FAVS) break;
    }
    return out;
  }

  function merge(saved) {
    const S = Object.assign(C.clone(DEFAULTS), saved && typeof saved === "object" ? saved : {});
    C.normalizeAppearance(S);
    if (!Object.prototype.hasOwnProperty.call(LAYOUT_WIDTH_REM, S.layout)) S.layout = DEFAULTS.layout;
    S.favTeams = cleanFavs(S.favTeams);
    S.favSeries = cleanFavs(S.favSeries);
    for (const k of TOGGLES) S[k] = !!S[k];
    S.refreshMin = C.clamp(Math.round(C.num(Number(S.refreshMin), 30)), 15, 240);
    return S;
  }

  // Everything except the cache: tells "settings changed" from "cache was saved".
  function settingsKey(S) {
    const copy = Object.assign({}, S);
    delete copy.cache;
    return JSON.stringify(copy);
  }
  // Changing favourites needs new data; nothing else does.
  const fetchKey = (S) => S.favTeams.map(t => t.id).join(",") + "|" + S.favSeries.map(s => s.id).join(",");

  const hasFavs = (S) => S.favTeams.length > 0 || S.favSeries.length > 0;

  // ---------- requests ----------
  // type "t" = team, "s" = series; month = "YYYYMM"
  const monthUrl = (type, id, month) => FEED + (type === "t" ? "&team=" : "&league=") + encodeURIComponent(id) + "&dates=" + encodeURIComponent(month);
  const liveUrl = (seriesId) => FEED + "&league=" + encodeURIComponent(seriesId);   // the series' current matches only
  const seriesListUrl = () => FEED;
  const searchQuery = (q) => String(q || "").replace(/[^\p{L}\p{N} ]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 40);
  const teamSearchUrl = (q) => SEARCH + "?query=" + encodeURIComponent(searchQuery(q)) + "&limit=8&type=team&sport=cricket";

  // ball by ball, 25 balls a page, oldest first
  const playUrl = (seriesId, eventId, page) => PLAY + encodeURIComponent(seriesId) + "/playbyplay?event=" + encodeURIComponent(eventId) + "&page=" + page;

  // ---------- response ----------
  function apiError(json) {
    if (!json || typeof json !== "object") return "No answer from ESPN.";
    if (json.code >= 400) return "ESPN said: " + String(json.message || json.detail || "error " + json.code).slice(0, 120);
    return "";
  }

  const ENTITIES = { "&amp;": "&", "&#39;": "'", "&quot;": "\"", "&lt;": "<", "&gt;": ">" };
  const text = (v, n) => str(v, n).replace(/&(amp|#39|quot|lt|gt);/g, (e) => ENTITIES[e]);

  function feedSeries(json) {
    const err = apiError(json);
    if (err) throw new Error(err);
    if (!Array.isArray(json.sports)) throw new Error("Unexpected answer from ESPN.");
    const leagues = json.sports[0] && json.sports[0].leagues;
    return Array.isArray(leagues) ? leagues.filter(l => l && typeof l === "object") : [];
  }

  // "Sri Lanka tour of India 2026/27" -> "Sri Lanka tour of India"
  const seriesName = (l) => text(l.name || l.shortName, 90).replace(/\s+\d{4}(\/\d{2,4})?$/, "");

  function formatOf(cls) {
    const s = cls ? String(cls.eventType || "") || String(cls.generalClassCard || "") : "";
    if (/T20|Twenty/i.test(s)) return "t20";
    if (/Test|First.class/i.test(s)) return "test";
    return /ODI|List A|OD\b/i.test(s) ? "odi" : "other";
  }

  function side(c) {
    const id = String(c && c.id != null ? c.id : "");
    const name = text(c && (c.displayName || c.name), 60);
    if (!idOk(id) || !name) return null;
    return { id, name, ab: text(c.abbreviation, 8), score: str(c.score, 60), win: c.winner === true };
  }

  // One event of the feed -> the small model kept in the cache; null when it is unusable.
  function parseEvent(e, series) {
    if (!e || typeof e !== "object" || !Array.isArray(e.competitors) || !series) return null;
    const id = String(e.id == null ? "" : e.id), sid = String(series.id == null ? "" : series.id);
    const start = Date.parse(e.date), end = Date.parse(e.endDate);
    const teams = e.competitors.slice(0, 2).sort((a, b) => ((a && a.order) || 0) - ((b && b.order) || 0)).map(side);
    if (!idOk(id) || !idOk(sid) || !Number.isFinite(start) || teams.length !== 2 || !teams[0] || !teams[1]) return null;
    const full = e.fullStatus || {}, type = full.type || {};
    const raw = type.state || e.status;
    const state = raw === "in" || raw === "post" ? raw : "pre";
    return {
      id, start,
      end: Number.isFinite(end) && end > start ? end : start + 12 * HOUR,
      state,
      status: str(type.description, 40),
      day: Math.round(C.num(Number(full.dayNumber), 0)),
      fmt: formatOf(e.class),
      title: text(e.title, 60),
      series: { id: sid, name: seriesName(series) || "Cricket" },
      t: teams,
      text: state === "pre" ? "" : text(full.summary || e.summary, 120)
    };
  }

  // A team, series or current-matches answer -> matches.
  function parseMatches(json) {
    const out = [];
    for (const l of feedSeries(json)) {
      for (const e of Array.isArray(l.events) ? l.events : []) {
        const m = parseEvent(e, l);
        if (m) out.push(m);
      }
    }
    return out;
  }

  // The series being played now, for the favourites list in Customize.
  function parseSeriesList(json) {
    const out = [], seen = new Set();
    for (const l of feedSeries(json)) {
      const id = String(l.id == null ? "" : l.id), name = seriesName(l);
      if (!idOk(id) || !name || seen.has(id)) continue;
      seen.add(id);
      out.push({ id, name });
    }
    return out.sort((a, b) => a.name.localeCompare(b.name));
  }

  function parseTeamSearch(json) {
    if (!json || typeof json !== "object" || !Array.isArray(json.items)) throw new Error("Unexpected answer from ESPN.");
    return json.items.map(i => {
      const id = String(i && i.id != null ? i.id : ""), name = text(i && (i.displayName || i.name), 80);
      return i && i.type === "team" && idOk(id) && name ? { id, name } : null;
    }).filter(Boolean).slice(0, 8);
  }

  // Built-in entries whose name contains what was typed.
  function filterByName(list, q, limit) {
    const s = String(q || "").trim().toLowerCase();
    return list.filter(x => !s || x.name.toLowerCase().includes(s)).slice(0, limit || 8);
  }

  // ---------- which matches count ----------
  const isFavTeam = (m, S) => S.favTeams.some(t => t.id === m.t[0].id || t.id === m.t[1].id);
  const isFav = (m, S) => isFavTeam(m, S) || S.favSeries.some(s => s.id === m.series.id);
  const formatOn = (m, S) => (m.fmt === "test" ? S.fmtTest : m.fmt === "odi" ? S.fmtOdi : m.fmt === "t20" ? S.fmtT20 : true);

  const OFF = /postpone|cancel/i;

  // "live", "done", "soon" or "off" (postponed, cancelled, or too old to trust).
  function phaseAt(m, now) {
    if (OFF.test(m.status)) return "off";
    if (m.state === "post") return "done";
    if (m.state === "in") return now > m.end + DAY ? "done" : "live";
    return now - m.start > DAY ? "off" : "soon";
  }

  // Only favourites in a wanted format are shown, however the cache got them.
  const favMatches = (cache, S) => Object.values((cache && cache.matches) || {}).filter(m => isFav(m, S) && formatOn(m, S));

  // Live first, then matches of favourite teams, then the most recent.
  function pickResults(matches, S, now, limit) {
    const rows = matches.filter(m => ["live", "done"].includes(phaseAt(m, now)));
    const rank = (m) => (phaseAt(m, now) === "live" ? 0 : isFavTeam(m, S) ? 1 : 2);
    rows.sort((a, b) => rank(a) - rank(b) || b.start - a.start);
    return rows.slice(0, limit || MAX_RESULTS_SHOWN);
  }

  // Matches of favourite teams first, then the soonest start.
  function pickUpcoming(matches, S, now, limit) {
    const rows = matches.filter(m => phaseAt(m, now) === "soon");
    rows.sort((a, b) => (isFavTeam(b, S) - isFavTeam(a, S)) || a.start - b.start);
    return rows.slice(0, limit || UPCOMING_SHOWN);
  }

  // ---------- months ----------
  const pad2 = (n) => String(n).padStart(2, "0");
  function monthKey(ms) {
    const d = new Date(ms);
    return d.getUTCFullYear() + pad2(d.getUTCMonth() + 1);
  }
  const monthEndMs = (key) => Date.UTC(+key.slice(0, 4), +key.slice(4), 1);

  // The months covering the days shown around today, this one first.
  function monthsFor(now) {
    const out = new Set([monthKey(now), monthKey(now - BACK_DAYS * DAY)]);
    for (let t = now; t < now + AHEAD_DAYS * DAY; t += 14 * DAY) out.add(monthKey(t));
    out.add(monthKey(now + AHEAD_DAYS * DAY));
    return [...out];
  }

  // ---------- the cache ----------
  // { fetchedAt, liveAt, matches: { id: match }, months: { "t:6|202612": at }, failed: { "t:6|202612": at } }
  const emptyCache = () => ({ fetchedAt: 0, liveAt: 0, matches: {}, months: {}, failed: {} });

  // ESPN's feeds don't agree with each other: some answer with a score minutes old, or none.
  // True when `next` is behind `prev`. A finished match's score is taken as it comes.
  function behind(prev, next, state) {
    if (!next) return true;
    if (state === "post") return false;
    const read = (score) => {
      const s = splitScore(score), parts = s.main.split("&");
      return { innings: parts.length, overs: s.overs ? Number(s.overs) : NaN, runs: parseInt(parts[parts.length - 1], 10) };
    };
    const a = read(prev), b = read(next);
    if (a.innings !== b.innings) return b.innings < a.innings;
    if (b.overs !== a.overs) return b.overs < a.overs;
    return b.runs < a.runs;
  }

  function keepScores(old, m) {
    if (!old || m.state === "pre") return m;
    const t = m.t.map(s => {
      const was = old.t.find(o => o.id === s.id);
      return was && was.score && behind(was.score, s.score, m.state) ? Object.assign({}, s, { score: was.score }) : s;
    });
    return Object.assign({}, m, { t });
  }

  // Add matches, keeping the newest copy of each.
  function putMatches(cache, matches, now) {
    const all = Object.assign({}, cache.matches);
    for (const m of matches) {
      const old = all[m.id];
      if (!old || (old.at || 0) <= now) all[m.id] = Object.assign({}, keepScores(old, m), { at: now });
    }
    return Object.assign({}, cache, { matches: all, fetchedAt: now });
  }

  function storeMonth(cache, key, matches, now) {
    const c = putMatches(cache, matches, now);
    const failed = Object.assign({}, c.failed);
    delete failed[key];
    return Object.assign({}, c, { months: Object.assign({}, c.months, { [key]: now }), failed });
  }

  function markFailed(cache, keys, now) {
    const failed = Object.assign({}, cache.failed);
    for (const k of keys) failed[k] = now;
    return Object.assign({}, cache, { failed });
  }

  // Mark everything due again (the refresh button).
  const markAllDue = (cache) => Object.assign({}, cache, { liveAt: 0, months: {}, failed: {} });

  const targets = (S) => S.favTeams.map(t => "t:" + t.id).concat(S.favSeries.map(s => "s:" + s.id));

  // Drop what isn't shown any more (not a favourite, too old, too far ahead) and cap the size.
  function prune(cache, S, now) {
    const keep = Object.values(cache.matches).filter(m => isFav(m, S) && m.start > now - BACK_DAYS * DAY && m.start < now + AHEAD_DAYS * DAY);
    keep.sort((a, b) => Math.abs(a.start - now) - Math.abs(b.start - now));
    const matches = {};
    for (const m of keep.slice(0, MAX_CACHE)) matches[m.id] = m;
    const wanted = new Set();
    for (const t of targets(S)) for (const month of monthsFor(now)) wanted.add(t + "|" + month);
    const pick = (map) => Object.fromEntries(Object.entries(map || {}).filter(([k]) => wanted.has(k)));
    return Object.assign({}, cache, { matches, months: pick(cache.months), failed: pick(cache.failed) });
  }

  // ---------- what to fetch ----------
  function monthDue(at, month, S, now) {
    if (!at) return true;
    const current = monthKey(now);
    if (month === current) return now - at >= S.refreshMin * MIN;
    if (month > current) return now - at >= Math.max(FUTURE_MONTH_MS, S.refreshMin * MIN);
    return at < monthEndMs(month) + 2 * DAY && now - at >= PAST_MONTH_MS;
  }

  // Stumps and finished days need no minute-by-minute checks; the normal refresh picks up the next session.
  const inPlay = (m, now) => {
    const p = phaseAt(m, now);
    if (p === "live") return !/stumps/i.test(m.status);
    return p === "soon" && m.start - now <= 90e3 && now - m.start < 12 * HOUR;
  };

  // Stoppages long enough to slow down for. Drinks and time-outs are over too soon to count.
  const PAUSED = /innings break|lunch|\btea\b|dinner|supper|rain|bad light|wet|delay/i;

  // How long between live checks: longer only when every watched match is stopped.
  function liveEveryMs(cache, S, now) {
    const on = favMatches(cache, S).filter(m => inPlay(m, now));
    return on.length && on.every(m => PAUSED.test(m.status)) ? BREAK_MS : LIVE_MS;
  }

  // Series with a watched match in play (or about to start): they get checked often.
  function liveSeries(cache, S, now) {
    if (!S.liveUpdates) return [];
    return [...new Set(favMatches(cache, S).filter(m => inPlay(m, now)).map(m => m.series.id))];
  }

  // The requests that are due now, in order. Each task: { kind, ... } for the page to run.
  function dueTasks(cache, S, now) {
    const c = cache || emptyCache();
    const tasks = [];
    for (const month of monthsFor(now)) {
      for (const target of targets(S)) {
        const key = target + "|" + month;
        if (c.failed && now - (c.failed[key] || 0) < FAILED_MS) continue;
        if (!monthDue(c.months[key], month, S, now)) continue;
        tasks.push({ kind: "month", type: target[0], id: target.slice(2), month, key });
      }
    }
    if (now - (c.liveAt || 0) >= liveEveryMs(c, S, now) - 2000) {
      for (const series of liveSeries(c, S, now)) tasks.push({ kind: "live", series });
    }
    return tasks;
  }

  // A live check came back: update the scores. A match that was in play but is gone from the
  // list has finished, so the months of its teams and series are fetched again.
  function applyLive(cache, seriesId, matches, now) {
    const seen = new Set(matches.map(m => m.id));
    const ended = Object.values(cache.matches).filter(m => m.series.id === seriesId && phaseAt(m, now) === "live" && !seen.has(m.id));
    let c = Object.assign({}, putMatches(cache, matches, now), { liveAt: now });
    if (ended.length) {
      const stale = new Set();
      for (const m of ended) for (const t of ["s:" + seriesId, "t:" + m.t[0].id, "t:" + m.t[1].id]) stale.add(t + "|" + monthKey(m.start));
      const months = Object.assign({}, c.months);
      for (const key of stale) if (now - (months[key] || 0) >= RECHECK_MS) delete months[key];
      c = Object.assign({}, c, { months });
    }
    return { cache: c, ended: ended.length > 0 };
  }

  // after n consecutive failures: 1 min, 2 min, 5 min, then 10 min
  function retryDelayMs(failures) {
    const steps = [60000, 120000, 300000, 600000];
    return steps[Math.min(Math.max(failures, 1), steps.length) - 1];
  }

  // When to run the next refresh. Most of the time that is a cheap check that fetches nothing.
  function nextDelayMs(cache, S, now, failures) {
    if (failures > 0) return retryDelayMs(failures);
    const c = cache || emptyCache();
    let delay = 60e3;
    if (liveSeries(c, S, now).length) delay = Math.max(5e3, (c.liveAt || 0) + liveEveryMs(c, S, now) - now);
    // wake up for a start a favourite is about to have
    if (S.liveUpdates) {
      for (const m of favMatches(c, S)) {
        if (phaseAt(m, now) === "soon" && m.start - 60e3 > now) delay = Math.min(delay, Math.max(15e3, m.start - 60e3 - now));
      }
    }
    return delay;
  }

  // ---------- scores ----------
  // "80/6 (14.4/20 ov, target 108)" -> { main: "80/6", overs: "14.4" }
  function splitScore(score) {
    const s = String(score || "");
    const overs = /\((\d+(?:\.\d)?)(?:\/\d+)? ov/.exec(s);
    return { main: s.replace(/\s*\(.*$/, ""), overs: overs ? overs[1] : "" };
  }

  // wickets lost so far across a side's innings ("159" is all out, "87/2" is two down)
  function wickets(score) {
    return splitScore(score).main.split("&").map(x => x.trim()).filter(x => /^\d/.test(x))
      .reduce((n, inn) => { const w = /\/(\d+)/.exec(inn); return n + (w ? +w[1] : 10); }, 0);
  }
  const innings = (m) => m.t.reduce((n, s) => n + splitScore(s.score).main.split("&").filter(x => /^\s*\d/.test(x)).length, 0);

  // how many innings a score string holds, and the runs in the latest
  const inningsRuns = (score) => {
    const parts = splitScore(score).main.split("&").map(x => parseInt(x, 10)).filter(Number.isFinite);
    return { count: parts.length, runs: parts.length ? parts[parts.length - 1] : 0 };
  };

  // ---------- alerts ----------
  const vs = (m) => m.t[0].name + " v " + m.t[1].name;
  const compLabel = (m) => [m.series.name, m.title].filter(Boolean).join(" · ");
  const BREAK = /innings break/i;

  // Compare matches before and after a fetch: starts, wickets, team totals, innings breaks and results.
  // `byBall` holds the ids of matches whose wickets are announced ball by ball instead.
  function diffEvents(before, after, S, now, previousAt, byBall) {
    if (!S.alerts || !Number.isFinite(previousAt) || now - previousAt > ALERT_GAP_MS) return [];
    const prev = new Map(before.map(m => [m.id, m]));
    const out = [];
    const push = (title, body) => out.push({ source: "Cricket", title, body });
    for (const m of after) {
      const p = prev.get(m.id);
      if (!p || !isFav(m, S) || !formatOn(m, S)) continue;
      const was = phaseAt(p, now), is = phaseAt(m, now);
      if (was === "soon" && is === "live" && S.alertStart) push("Under way · " + vs(m), compLabel(m));
      if (was === "live" && is === "done") {
        if (S.alertResult) push(m.text || "Finished · " + vs(m), [vs(m), compLabel(m)].join(" · "));
        continue;
      }
      if (was !== "live" || is !== "live") continue;
      if (S.alertWickets && !(byBall && byBall.has(m.id))) {
        m.t.forEach((s, i) => {
          const fell = wickets(s.score) - wickets(p.t[i].score);
          // a score appearing for the first time (or all out losing its "/") is not a wicket falling now
          if (fell <= 0 || fell > 3 || !p.t[i].score) return;
          const sc = splitScore(s.score), last = sc.main.split("&").pop().trim();
          push((fell > 1 ? fell + " wickets · " : "Wicket · ") + s.name + " " + last + (last.includes("/") ? "" : " all out") +
            (sc.overs ? " (" + sc.overs + " ov)" : ""), compLabel(m));
        });
      }
      if (S.alertMilestones) {
        m.t.forEach((s, i) => {
          const is_ = inningsRuns(s.score), before_ = inningsRuns(p.t[i].score);
          // only within one innings; a new one starts from nothing
          if (is_.count !== before_.count) return;
          const reached = milestone(before_.runs, is_.runs);
          const sc = splitScore(s.score);
          if (reached) push(reached + " up · " + s.name, [sc.main.split("&").pop().trim() + (sc.overs ? " (" + sc.overs + " ov)" : ""), compLabel(m)].join(" · "));
        });
      }
      const broke = BREAK.test(m.status) && !BREAK.test(p.status);
      const next = innings(m) > innings(p) && innings(p) > 0 && !BREAK.test(p.status);
      if ((broke || next) && S.alertBreak) push("Innings break · " + vs(m), [m.text, compLabel(m)].filter(Boolean).join(" · "));
    }
    return out;
  }

  // ---------- ball by ball ----------
  // the highest multiple of 50 passed in going from `was` to `is` runs, else 0
  const milestone = (was, is) => (Math.floor(is / 50) > Math.floor(was / 50) ? Math.floor(is / 50) * 50 : 0);

  // One page -> { pages, last, balls }: how many pages there are, the newest ball on this one,
  // its wickets and its batters' fifties and hundreds. A match ESPN doesn't cover ball by ball has no pages.
  function parseBalls(json) {
    const c = json && json.commentary;
    if (!c || !Array.isArray(c.items)) return { pages: 0, last: 0, balls: [] };
    const who = (p) => text(p && p.athlete && p.athlete.displayName, 40);
    let last = 0;
    const balls = [];
    for (const i of c.items) {
      const seq = Number(i && i.sequence);
      if (!Number.isFinite(seq)) continue;
      last = Math.max(last, seq);
      const d = i.dismissal || {}, inn = i.innings || {}, bat = i.batsman || {};
      const ball = {
        seq,
        over: str(String((i.over && i.over.overs) != null ? i.over.overs : ""), 6),
        team: text(i.team && i.team.displayName, 60),
        score: Number.isFinite(inn.runs) && Number.isFinite(inn.wickets) ? inn.runs + "/" + inn.wickets : ""
      };
      // `totalRuns` is the batter's score, `runs` what they took off this ball
      const reached = Number.isFinite(bat.totalRuns) && Number.isFinite(bat.runs) ? milestone(bat.totalRuns - bat.runs, bat.totalRuns) : 0;
      if (reached) {
        balls.push(Object.assign({ kind: "milestone", batter: who(bat), reached, runs: bat.totalRuns,
          faced: Number.isFinite(bat.faced) ? bat.faced : 0 }, ball));
      }
      if (d.dismissal === true) {
        balls.push(Object.assign({ kind: "wicket", batter: who(d.batsman), bowler: who(d.bowler) || who(i.bowler),
          fielder: who(d.fielder), keeper: !!(d.fielder && d.fielder.isKeeper), how: str(d.type, 30).toLowerCase() }, ball));
      }
    }
    return { pages: Math.max(0, Math.round(C.num(Number(c.pageCount), 0))), last, balls };
  }

  // "c Curtis b Connolly", "lbw b Agar", "run out (Harrison)"
  function howOut(b) {
    const f = b.fielder ? (b.keeper ? "†" : "") + b.fielder : "";
    const by = b.bowler ? "b " + b.bowler : "";
    if (b.how === "caught") return f && b.fielder !== b.bowler ? "c " + f + " " + by : "c & " + by;
    if (b.how === "bowled") return by;
    if (b.how === "lbw" || b.how === "leg before wicket") return "lbw " + by;
    if (b.how === "stumped") return ["st", f, by].filter(Boolean).join(" ");
    if (b.how === "run out") return "run out" + (f ? " (" + f + ")" : "");
    return [b.how, by].filter(Boolean).join(" ");
  }

  function ballNotes(m, balls, S) {
    if (!S.alerts || !isFav(m, S) || !formatOn(m, S)) return [];
    const out = [];
    for (const b of balls) {
      const wicket = b.kind === "wicket";
      if (!(wicket ? S.alertWickets : S.alertMilestones)) continue;
      const over = b.over ? " (" + b.over + " ov)" : "";
      const total = [b.team, b.score].filter(Boolean).join(" ");
      out.push(wicket
        ? { source: "Cricket", title: "Wicket · " + (b.batter || b.team), body: [howOut(b), total + over].filter(Boolean).join(" · ") }
        : { source: "Cricket", title: b.reached + " · " + (b.batter || b.team),
          body: [b.runs + (b.faced ? " off " + b.faced + " balls" : " runs"), total + over].join(" · ") });
    }
    return out.slice(-MAX_BALL_NOTES);
  }

  // Matches worth following ball by ball: in play now, or until this very check.
  function ballMatches(before, after, S, now) {
    if (!S.alerts || !S.liveUpdates || !(S.alertWickets || S.alertMilestones)) return [];
    const on = new Set(before.concat(after).filter(m => inPlay(m, now)).map(m => m.id));
    return after.filter(m => on.has(m.id));
  }

  // Read the balls bowled since last time. `state` is what the previous call returned and
  // `get(page)` resolves with parseBalls() of that page. The first call, or one after a long
  // gap, only notes where the match has got to.
  async function followBalls(state, get, now) {
    const fresh = !state || now - state.at > ALERT_GAP_MS;
    let page = fresh ? 1 : state.page;
    let res = await get(page);
    if (!res.pages) return { state: null, balls: [] };
    let balls = res.balls, last = res.last;
    if (fresh && res.pages > 1) {
      page = res.pages;
      last = (await get(page)).last;
    }
    while (!fresh && page < res.pages) {
      res = await get(++page);
      balls = balls.concat(res.balls);
      last = Math.max(last, res.last);
    }
    return {
      state: { page, seq: Math.max(last, fresh ? 0 : state.seq), at: now },
      balls: fresh ? [] : balls.filter(b => b.seq > state.seq)
    };
  }

  // ---------- formatting ----------
  const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const localDay = (ms) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };

  function timeLabel(ms, hour12) {
    const d = new Date(ms), hh = d.getHours(), mm = pad2(d.getMinutes());
    return hour12 ? ((hh % 12) || 12) + ":" + mm + " " + (hh < 12 ? "AM" : "PM") : pad2(hh) + ":" + mm;
  }

  // "Today", "Tomorrow", "Yesterday", "Sat", or "3 Jan" when it is further off
  function dayLabel(ms, now) {
    const diff = Math.round((localDay(ms) - localDay(now)) / DAY);
    if (diff === 0) return "Today";
    if (diff === 1) return "Tomorrow";
    if (diff === -1) return "Yesterday";
    const d = new Date(ms);
    return Math.abs(diff) <= 6 ? DAY_NAMES[d.getDay()] : d.getDate() + " " + MONTH_NAMES[d.getMonth()];
  }

  // the corner of a result row: "Live", "Day 4", "Day 3 · Stumps", "Innings break", or the day it was played
  function tagText(m, now) {
    if (phaseAt(m, now) !== "live") return dayLabel(m.start, now);   // ESPN's end dates are loose, so a match is dated by its start
    const day = m.fmt === "test" && m.day > 0 ? "Day " + m.day : "";
    const what = m.status && m.status !== "Live" ? m.status : "";
    return [day, what].filter(Boolean).join(" · ") || "Live";
  }

  // under an upcoming match: "3rd T20I" for internationals, the series for league games
  const upcomingLabel = (m) => (/T20I|ODI|Test/.test(m.title) ? m.title : m.series.name);

  function ageText(ms) {
    const m = Math.floor(ms / MIN);
    if (m < 1) return "just now";
    if (m < 60) return m + " min ago";
    const h = Math.floor(m / 60);
    return h < 24 ? h + " h ago" : Math.floor(h / 24) + " d ago";
  }

  // Short names for the compact layout. ESPN gives one; otherwise "Mumbai Indians" -> MI.
  function abbr(team) {
    if (team && team.ab) return team.ab.slice(0, 6).toUpperCase();
    const words = String((team && team.name) || "").replace(/[^A-Za-z0-9 ]+/g, "").split(/\s+/).filter(Boolean);
    if (!words.length) return "???";
    return (words.length === 1 ? words[0].slice(0, 3) : words.slice(0, 3).map(w => w[0]).join("")).toUpperCase();
  }

  // Up to three letters for the crest circle ("SA-W" -> "SA").
  const crestText = (team) => abbr(team).split("-")[0].slice(0, 3);

  // A steady colour per team for the crest circle.
  const crestHue = (id) => (Math.abs(parseInt(id, 10) || 0) * 47) % 360;

  // The saved cache comes from disk: repair it or drop it.
  function normalizeCache(c) {
    if (!c || typeof c !== "object" || !Number.isFinite(c.fetchedAt) || !c.matches || typeof c.matches !== "object") return null;
    const teamOk = (s) => s && typeof s === "object" && idOk(String(s.id)) && typeof s.name === "string" && typeof s.score === "string";
    const matches = {};
    for (const m of Object.values(c.matches).slice(0, MAX_CACHE)) {
      if (m && typeof m === "object" && idOk(String(m.id)) && Number.isFinite(m.start) && Number.isFinite(m.end) && ["pre", "in", "post"].includes(m.state) &&
        m.series && idOk(String(m.series.id)) && Array.isArray(m.t) && m.t.length === 2 && m.t.every(teamOk)) matches[m.id] = m;
    }
    const stamps = (map) => Object.fromEntries(Object.entries(map && typeof map === "object" ? map : {})
      .filter(([k, at]) => /^[ts]:\d{1,9}\|\d{6}$/.test(k) && Number.isFinite(at)));
    return { fetchedAt: c.fetchedAt, liveAt: Number.isFinite(c.liveAt) ? c.liveAt : 0, matches, months: stamps(c.months), failed: stamps(c.failed) };
  }

  root.CricketShared = {
    LAYOUT_WIDTH_REM, TEAMS, SERIES, MAX_FAVS, UPCOMING_SHOWN, DEFAULTS,
    merge, settingsKey, fetchKey, hasFavs,
    monthUrl, liveUrl, playUrl, seriesListUrl, teamSearchUrl, searchQuery,
    apiError, parseEvent, parseMatches, parseSeriesList, parseTeamSearch, filterByName, formatOf,
    isFavTeam, isFav, formatOn, phaseAt, favMatches, pickResults, pickUpcoming,
    monthKey, monthsFor, emptyCache, putMatches, storeMonth, markFailed, markAllDue, prune,
    dueTasks, liveSeries, applyLive, retryDelayMs, nextDelayMs,
    splitScore, wickets, diffEvents, parseBalls, howOut, ballNotes, ballMatches, followBalls,
    timeLabel, dayLabel, tagText, compLabel, upcomingLabel, ageText, abbr, crestText, crestHue,
    normalizeCache
  };
  if (typeof module !== "undefined") module.exports = root.CricketShared;
})(typeof window !== "undefined" ? window : globalThis);
