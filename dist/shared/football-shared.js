/* Football Scores logic: settings, ESPN request URLs and response parsing, choosing
   which matches to show, what to fetch next, goal / kick-off / full-time alerts and
   formatting. No DOM and no network calls in here (the widget page does the fetching),
   so everything is testable in Node.
   Data: ESPN's public JSON feed (site.api.espn.com). It is not an official, documented
   API, so it can change without notice. Only the user's favourite teams and leagues are
   fetched, never a whole league's worth of data. */
(function (root) {
  "use strict";
  const C = root.WidgetCommon || (typeof require !== "undefined" ? require("./common.js") : null);

  const BASE = "https://site.api.espn.com/apis/site/v2/sports/soccer/";
  const SEARCH = "https://site.web.api.espn.com/apis/common/v3/search";
  const LAYOUT_WIDTH_REM = { compact: 17, full: 23 };
  const MIN = 60e3, HOUR = 3600e3, DAY = 86400e3;

  const MAX_FAVS = 8;                  // per list (teams, leagues)
  const MAX_RESULTS_SHOWN = 12;
  const UPCOMING_SHOWN = 3;
  const MATCH_MS = 4 * HOUR;           // a match that started longer ago than this is over, whatever the data says
  const TEAM_SCHEDULE_MS = 3 * HOUR;   // a team's results are fetched again after this long (or when a match ends)
  const TEAM_FIXTURES_MS = 6 * HOUR;
  const FUTURE_DAY_MS = 6 * HOUR;      // a league matchday still to come is re-checked this rarely
  const LIVE_MS = 60e3;                // live scores are checked this often while a favourite plays
  const MATCHDAYS_BACK = 2, MATCHDAYS_AHEAD = 2;   // matchdays fetched around today for a favourite league
  const ALERT_GAP_MS = 20 * MIN;       // no alerts when the previous data is older than this (e.g. after a restart)
  const MAX_CACHE = 300;

  // Leagues and cups the user can pick as favourites (ESPN's league slugs).
  const LEAGUES = [
    { slug: "eng.1", name: "Premier League" }, { slug: "esp.1", name: "La Liga" }, { slug: "ita.1", name: "Serie A" },
    { slug: "ger.1", name: "Bundesliga" }, { slug: "fra.1", name: "Ligue 1" }, { slug: "ned.1", name: "Eredivisie" },
    { slug: "por.1", name: "Primeira Liga" }, { slug: "sco.1", name: "Scottish Premiership" }, { slug: "tur.1", name: "Süper Lig" },
    { slug: "bel.1", name: "Belgian Pro League" }, { slug: "eng.2", name: "EFL Championship" },
    { slug: "usa.1", name: "MLS" }, { slug: "mex.1", name: "Liga MX" }, { slug: "bra.1", name: "Brasileirão" },
    { slug: "arg.1", name: "Argentine Liga Profesional" }, { slug: "ind.1", name: "Indian Super League" },
    { slug: "aus.1", name: "A-League Men" }, { slug: "jpn.1", name: "J1 League" },
    { slug: "uefa.champions", name: "Champions League" }, { slug: "uefa.europa", name: "Europa League" },
    { slug: "uefa.europa.conf", name: "Conference League" }, { slug: "conmebol.libertadores", name: "Copa Libertadores" },
    { slug: "concacaf.champions", name: "Concacaf Champions Cup" }, { slug: "afc.champions", name: "AFC Champions League" },
    { slug: "fifa.cwc", name: "Club World Cup" },
    { slug: "eng.fa", name: "FA Cup" }, { slug: "eng.league_cup", name: "Carabao Cup" }, { slug: "esp.copa_del_rey", name: "Copa del Rey" },
    { slug: "ita.coppa_italia", name: "Coppa Italia" }, { slug: "ger.dfb_pokal", name: "DFB-Pokal" }, { slug: "fra.coupe_de_france", name: "Coupe de France" },
    { slug: "fifa.world", name: "World Cup" }, { slug: "uefa.euro", name: "Euros" }, { slug: "conmebol.america", name: "Copa América" },
    { slug: "caf.nations", name: "Africa Cup of Nations" }, { slug: "afc.asian.cup", name: "AFC Asian Cup" },
    { slug: "uefa.nations", name: "Nations League" }, { slug: "fifa.friendly", name: "International friendlies" },
    { slug: "fifa.worldq.uefa", name: "World Cup qualifying (UEFA)" }, { slug: "fifa.worldq.conmebol", name: "World Cup qualifying (CONMEBOL)" },
    { slug: "fifa.worldq.caf", name: "World Cup qualifying (CAF)" }, { slug: "fifa.worldq.afc", name: "World Cup qualifying (AFC)" },
    { slug: "fifa.worldq.concacaf", name: "World Cup qualifying (Concacaf)" }, { slug: "uefa.euroq", name: "Euro qualifying" }
  ];

  const DEFAULTS = Object.assign({}, C.APPEARANCE_DEFAULTS, {
    layout: "full",            // compact | full
    favTeams: [],              // [{ id, name, league }]
    favLeagues: [],            // [{ slug, name }]
    hour12: false,
    refreshMin: 30,            // how often a favourite league's matchday is re-checked
    liveUpdates: true,         // poll for scores while a favourite is playing
    alerts: true,              // goal / kick-off / full-time alerts in the Notch
    alertGoals: true,
    alertKickoff: false,
    alertFullTime: true
  });

  // ---------- settings ----------
  const str = (v, n) => (typeof v === "string" ? v.slice(0, n).trim() : "");
  const slugOk = (s) => typeof s === "string" && /^[a-z0-9._-]{2,40}$/.test(s);
  const idOk = (s) => /^\d{1,9}$/.test(s);

  function cleanTeams(list) {
    const out = [], seen = new Set();
    for (const f of Array.isArray(list) ? list : []) {
      if (!f || typeof f !== "object") continue;
      const id = String(f.id == null ? "" : f.id), name = str(f.name, 60);
      if (!idOk(id) || !name || seen.has(id)) continue;
      seen.add(id);
      out.push({ id, name, league: slugOk(f.league) ? f.league : "" });
      if (out.length >= MAX_FAVS) break;
    }
    return out;
  }

  function cleanLeagues(list) {
    const out = [], seen = new Set();
    for (const f of Array.isArray(list) ? list : []) {
      if (!f || typeof f !== "object") continue;
      const name = str(f.name, 60);
      if (!slugOk(f.slug) || !name || seen.has(f.slug)) continue;
      seen.add(f.slug);
      out.push({ slug: f.slug, name });
      if (out.length >= MAX_FAVS) break;
    }
    return out;
  }

  function merge(saved) {
    const S = Object.assign(C.clone(DEFAULTS), saved && typeof saved === "object" ? saved : {});
    C.normalizeAppearance(S);
    if (!Object.prototype.hasOwnProperty.call(LAYOUT_WIDTH_REM, S.layout)) S.layout = DEFAULTS.layout;
    S.favTeams = cleanTeams(S.favTeams);
    S.favLeagues = cleanLeagues(S.favLeagues);
    for (const k of ["hour12", "liveUpdates", "alerts", "alertGoals", "alertKickoff", "alertFullTime"]) S[k] = !!S[k];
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
  const fetchKey = (S) => S.favTeams.map(t => t.id).join(",") + "|" + S.favLeagues.map(l => l.slug).join(",");

  const hasFavs = (S) => S.favTeams.length > 0 || S.favLeagues.length > 0;

  // ---------- requests ----------
  const compactDate = (key) => key.replace(/-/g, "");
  const scheduleUrl = (teamId) => BASE + "all/teams/" + encodeURIComponent(teamId) + "/schedule";
  const fixturesUrl = (teamId) => scheduleUrl(teamId) + "?fixture=true";
  // no date = today's matches (and the league's list of matchdays)
  const scoreboardUrl = (slug, key) => BASE + encodeURIComponent(slug) + "/scoreboard" + (key ? "?dates=" + compactDate(key) : "");
  const searchQuery = (q) => String(q || "").replace(/[^\p{L}\p{N} ]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 40);
  const teamSearchUrl = (q) => SEARCH + "?query=" + encodeURIComponent(searchQuery(q)) + "&limit=8&type=team&sport=soccer";

  // ---------- response ----------
  function apiError(json) {
    if (!json || typeof json !== "object") return "No answer from ESPN.";
    if (typeof json.message === "string" && json.code >= 400) return "ESPN said: " + json.message.slice(0, 120);
    return "";
  }

  const goals = (s) => {
    const v = s && typeof s === "object" ? (s.value != null ? s.value : s.displayValue) : s;
    const n = typeof v === "string" ? Number(v) : v;
    return typeof n === "number" && Number.isInteger(n) && n >= 0 && n < 100 ? n : null;
  };

  function side(c) {
    const t = c && c.team;
    const id = String(t && t.id != null ? t.id : "");
    const name = str(t && (t.shortDisplayName || t.displayName), 60);
    if (!idOk(id) || !name) return null;
    return { id, name, ab: str(t.abbreviation, 6) };
  }

  // One ESPN event -> the small model kept in the cache; null when it is unusable.
  function parseEvent(e, fallbackLeague) {
    if (!e || typeof e !== "object") return null;
    const comp = Array.isArray(e.competitions) ? e.competitions[0] : null;
    if (!comp || !Array.isArray(comp.competitors)) return null;
    const home = comp.competitors.find(c => c && c.homeAway === "home") || comp.competitors[0];
    const away = comp.competitors.find(c => c && c.homeAway === "away") || comp.competitors[1];
    const h = side(home), a = side(away);
    const id = String(e.id == null ? "" : e.id);
    const start = Date.parse(e.date);
    const st = comp.status || {}, type = st.type || {};
    const lg = (e.league && slugOk(e.league.slug) ? e.league : fallbackLeague) || null;
    if (!idOk(id) || !h || !a || !Number.isFinite(start) || !lg || !slugOk(lg.slug)) return null;
    const state = type.state === "in" || type.state === "post" ? type.state : "pre";
    return {
      id, start, state,
      name: str(type.name, 40),
      clock: str(st.displayClock, 12),
      period: Math.round(C.num(Number(st.period), 0)),
      league: { slug: lg.slug, name: str(lg.name || lg.shortName, 60) || lg.slug },
      h, a,
      hg: state === "pre" ? null : goals(home && home.score),
      ag: state === "pre" ? null : goals(away && away.score)
    };
  }

  // A schedule or scoreboard answer -> matches.
  function parseEvents(json) {
    const err = apiError(json);
    if (err) throw new Error(err);
    const fb = Array.isArray(json.leagues) && json.leagues[0] ? { slug: json.leagues[0].slug, name: json.leagues[0].name } : null;
    return (Array.isArray(json.events) ? json.events : []).map(e => parseEvent(e, fb)).filter(Boolean);
  }

  // The matchdays of a league's season, as "YYYY-MM-DD", from a scoreboard answer.
  function parseCalendar(json) {
    const lg = json && Array.isArray(json.leagues) ? json.leagues[0] : null;
    const out = new Set();
    const add = (v) => { const m = typeof v === "string" ? /^(\d{4}-\d{2}-\d{2})/.exec(v) : null; if (m) out.add(m[1]); };
    for (const c of lg && Array.isArray(lg.calendar) ? lg.calendar : []) {
      if (typeof c === "string") add(c);
      else if (c && Array.isArray(c.entries)) for (const x of c.entries) add(x && x.startDate);
    }
    return [...out].sort().slice(0, 500);
  }

  function parseTeamSearch(json) {
    if (!json || typeof json !== "object" || !Array.isArray(json.items)) throw new Error("Unexpected answer from ESPN.");
    return json.items.map(i => {
      const id = String(i && i.id != null ? i.id : ""), name = str(i && (i.displayName || i.name), 60);
      if (!i || i.type !== "team" || !idOk(id) || !name) return null;
      const slug = slugOk(i.league) ? i.league : slugOk(i.defaultLeagueSlug) ? i.defaultLeagueSlug : "";
      return { id, name, league: slug, leagueName: leagueName(slug) };
    }).filter(Boolean).slice(0, 8);
  }

  function leagueName(slug) {
    const known = LEAGUES.find(l => l.slug === slug);
    return known ? known.name : "";
  }

  // ---------- days ----------
  const pad2 = (n) => String(n).padStart(2, "0");
  function dayKey(ms) {
    const d = new Date(ms);
    return d.getUTCFullYear() + "-" + pad2(d.getUTCMonth() + 1) + "-" + pad2(d.getUTCDate());
  }
  const dayStartMs = (key) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key); return Date.UTC(+m[1], +m[2] - 1, +m[3]); };

  // ---------- which matches count ----------
  const isFavTeam = (m, S) => S.favTeams.some(t => t.id === m.h.id || t.id === m.a.id);
  const isFav = (m, S) => isFavTeam(m, S) || S.favLeagues.some(l => l.slug === m.league.slug);

  const OFF = /POSTPONED|CANCEL|ABANDON/;

  // "live", "done", "soon" or "off" (postponed, cancelled, or too old to trust).
  function phaseAt(m, now) {
    if (OFF.test(m.name)) return "off";
    const over = now - m.start > MATCH_MS;
    if (m.state === "post") return "done";
    if (m.state === "in") return over ? "done" : "live";
    return over ? "off" : "soon";
  }

  // Only favourites are shown, however the cache got them.
  const favMatches = (cache, S) => Object.values(cache && cache.matches || {}).filter(m => isFav(m, S));

  // Live first, then matches of favourite teams, then the most recent.
  function pickResults(matches, S, now, limit) {
    const rows = matches.filter(m => ["live", "done"].includes(phaseAt(m, now)));
    const rank = (m) => (phaseAt(m, now) === "live" ? 0 : isFavTeam(m, S) ? 1 : 2);
    rows.sort((a, b) => rank(a) - rank(b) || b.start - a.start);
    return rows.slice(0, limit || MAX_RESULTS_SHOWN);
  }

  // Matches of favourite teams first, then the soonest kick-off.
  function pickUpcoming(matches, S, now, limit) {
    const rows = matches.filter(m => phaseAt(m, now) === "soon");
    rows.sort((a, b) => (isFavTeam(b, S) - isFavTeam(a, S)) || a.start - b.start);
    return rows.slice(0, limit || UPCOMING_SHOWN);
  }

  // ---------- the cache ----------
  // { fetchedAt, liveAt, matches: { id: match }, teams: { id: { sAt, fAt } }, leagues: { slug: { at, cal: [dates], days: { date: at } } } }
  const emptyCache = () => ({ fetchedAt: 0, liveAt: 0, matches: {}, teams: {}, leagues: {} });

  // Add matches, keeping the newest copy of each.
  function putMatches(cache, matches, now) {
    const all = Object.assign({}, cache.matches);
    for (const m of matches) {
      const old = all[m.id];
      if (!old || (old.at || 0) <= now) all[m.id] = Object.assign({}, m, { at: now });
    }
    return Object.assign({}, cache, { matches: all, fetchedAt: now });
  }

  // Drop what isn't shown any more (not a favourite, too old, too far ahead) and cap the size.
  function prune(cache, S, now) {
    const keep = Object.values(cache.matches).filter(m => isFav(m, S) && m.start > now - 21 * DAY && m.start < now + 60 * DAY);
    keep.sort((a, b) => Math.abs(a.start - now) - Math.abs(b.start - now));
    const matches = {};
    for (const m of keep.slice(0, MAX_CACHE)) matches[m.id] = m;
    const teams = {}, leagues = {};
    for (const t of S.favTeams) if (cache.teams[t.id]) teams[t.id] = cache.teams[t.id];
    for (const l of S.favLeagues) if (cache.leagues[l.slug]) leagues[l.slug] = cache.leagues[l.slug];
    return Object.assign({}, cache, { matches, teams, leagues });
  }

  function storeTeam(cache, id, kind, matches, now) {
    const c = putMatches(cache, matches, now);
    const t = Object.assign({ sAt: 0, fAt: 0 }, c.teams[id]);
    t[kind === "fixtures" ? "fAt" : "sAt"] = now;
    return Object.assign({}, c, { teams: Object.assign({}, c.teams, { [id]: t }) });
  }

  // Today's scoreboard for a league: its matches and the list of matchdays.
  function storeLeagueToday(cache, slug, matches, calendar, now) {
    const c = putMatches(cache, matches, now);
    const old = c.leagues[slug] || { at: 0, cal: [], days: {} };
    const l = { at: now, cal: calendar.length ? calendar : old.cal, days: old.days };
    return Object.assign({}, c, { leagues: Object.assign({}, c.leagues, { [slug]: l }) });
  }

  function storeLeagueDay(cache, slug, key, matches, now) {
    const c = putMatches(cache, matches, now);
    const old = c.leagues[slug] || { at: 0, cal: [], days: {} };
    const l = { at: old.at, cal: old.cal, days: Object.assign({}, old.days, { [key]: now }) };
    return Object.assign({}, c, { leagues: Object.assign({}, c.leagues, { [slug]: l }) });
  }

  // ---------- what to fetch ----------
  // Matchdays worth having for a league: the last few before today and the next few after it.
  function wantedDays(cal, today) {
    const past = cal.filter(k => k < today).slice(-MATCHDAYS_BACK);
    const ahead = cal.filter(k => k > today).slice(0, MATCHDAYS_AHEAD);
    return past.concat(ahead);
  }

  function dayDue(l, key, today, now) {
    const at = l.days[key];
    if (!at) return true;
    if (key < today) return at < dayStartMs(key) + 2 * DAY;       // one more look once the day is well over
    return now - at >= FUTURE_DAY_MS;
  }

  // Watched matches in play (or about to start): their leagues get checked often.
  function liveSlugs(cache, S, now) {
    if (!S.liveUpdates) return [];
    const slugs = new Set();
    for (const m of favMatches(cache, S)) {
      const p = phaseAt(m, now);
      if (p === "live" || (p === "soon" && m.start - now <= 90e3)) slugs.add(m.league.slug);
    }
    return [...slugs];
  }

  // The requests that are due now, in order. Each task: { kind, ... } for the page to run.
  function dueTasks(cache, S, now) {
    const c = cache || emptyCache();
    const tasks = [];
    const today = dayKey(now);
    for (const t of S.favTeams) {
      const e = c.teams[t.id] || {};
      if (!e.sAt || now - e.sAt >= TEAM_SCHEDULE_MS) tasks.push({ kind: "schedule", id: t.id });
      if (!e.fAt || now - e.fAt >= TEAM_FIXTURES_MS) tasks.push({ kind: "fixtures", id: t.id });
    }
    const covered = now - (c.liveAt || 0) < 2 * LIVE_MS;
    const live = new Set(liveSlugs(c, S, now));
    for (const l of S.favLeagues) {
      const e = c.leagues[l.slug] || { at: 0, cal: [], days: {} };
      if (!e.at || (now - e.at >= S.refreshMin * MIN && !(covered && live.has(l.slug)))) tasks.push({ kind: "today", slug: l.slug });
      for (const key of wantedDays(e.cal, today)) if (dayDue(e, key, today, now)) tasks.push({ kind: "day", slug: l.slug, key });
    }
    // the live check: today's scoreboard again for each league with a match in play
    if (live.size && now - (c.liveAt || 0) >= LIVE_MS - 5000) {
      for (const slug of live) if (!tasks.some(t => t.kind === "today" && t.slug === slug)) tasks.push({ kind: "live", slug });
    }
    return tasks;
  }

  // A live check came back: update the scores, and report matches that were in play but are gone from the list
  // (they have finished, so the teams' results and the league's days should be fetched again).
  function applyLive(cache, slug, matches, now) {
    const seen = new Set(matches.map(m => m.id));
    const ended = Object.values(cache.matches).filter(m => m.league.slug === slug && phaseAt(m, now) === "live" && !seen.has(m.id));
    let c = putMatches(cache, matches, now);
    c = Object.assign({}, c, { liveAt: now });
    if (ended.length) {
      const teams = Object.assign({}, c.teams);
      for (const m of ended) for (const id of [m.h.id, m.a.id]) if (teams[id]) teams[id] = { sAt: 0, fAt: 0 };
      const leagues = Object.assign({}, c.leagues);
      if (leagues[slug]) leagues[slug] = { at: 0, cal: leagues[slug].cal, days: {} };
      c = Object.assign({}, c, { teams, leagues });
    }
    return { cache: c, ended: ended.length > 0 };
  }

  // Mark everything due again (the refresh button).
  function markAllDue(cache) {
    const teams = {}, leagues = {};
    for (const id of Object.keys(cache.teams)) teams[id] = { sAt: 0, fAt: 0 };
    for (const slug of Object.keys(cache.leagues)) leagues[slug] = { at: 0, cal: cache.leagues[slug].cal, days: {} };
    return Object.assign({}, cache, { teams, leagues });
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
    if (liveSlugs(c, S, now).length) delay = Math.max(15e3, (c.liveAt || 0) + LIVE_MS - now);
    // wake up for a kick-off a favourite is about to have
    if (S.liveUpdates) {
      for (const m of favMatches(c, S)) {
        if (phaseAt(m, now) === "soon" && m.start - 60e3 > now) delay = Math.min(delay, Math.max(15e3, m.start - 60e3 - now));
      }
    }
    return delay;
  }

  // ---------- alerts ----------
  const score = (m) => m.h.name + " " + (m.hg == null ? 0 : m.hg) + "–" + (m.ag == null ? 0 : m.ag) + " " + m.a.name;
  const total = (m) => (m.hg || 0) + (m.ag || 0);

  // Compare matches before and after a fetch: goals, kick-offs and full time for favourites.
  function diffEvents(before, after, S, now, previousAt) {
    if (!S.alerts || !Number.isFinite(previousAt) || now - previousAt > ALERT_GAP_MS) return [];
    const prev = new Map(before.map(m => [m.id, m]));
    const out = [];
    for (const m of after) {
      const p = prev.get(m.id);
      if (!p || !isFav(m, S)) continue;
      const was = phaseAt(p, now), is = phaseAt(m, now);
      const comp = m.league.name;
      if (was === "soon" && (is === "live" || is === "done") && S.alertKickoff) {
        out.push({ source: "Football", title: "Kick-off · " + m.h.name + " v " + m.a.name, body: comp });
      }
      if (was !== "done" && (is === "live" || is === "done") && total(m) > total(p) && S.alertGoals) {
        out.push({ source: "Football", title: "Goal · " + score(m), body: [comp, is === "live" ? liveLabel(m, now) : ""].filter(Boolean).join(" · ") });
      }
      if (was === "live" && is === "done" && S.alertFullTime) {
        out.push({ source: "Football", title: "Full time · " + score(m), body: comp });
      }
    }
    return out;
  }

  // ---------- formatting ----------
  const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const localDay = (ms) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };

  function timeLabel(ms, hour12) {
    const d = new Date(ms), hh = d.getHours(), mm = pad2(d.getMinutes());
    return hour12 ? ((hh % 12) || 12) + ":" + mm + " " + (hh < 12 ? "AM" : "PM") : pad2(hh) + ":" + mm;
  }

  // "Today", "Tomorrow", "Yesterday" or "Sat"
  function dayLabel(ms, now) {
    const diff = Math.round((localDay(ms) - localDay(now)) / DAY);
    if (diff === 0) return "Today";
    if (diff === 1) return "Tomorrow";
    if (diff === -1) return "Yesterday";
    return DAY_NAMES[new Date(ms).getDay()];
  }

  // The minute of a live match: ESPN's minute plus the time since it was fetched, capped at the half's end.
  function liveLabel(m, now) {
    if (/HALFTIME/.test(m.name)) return "HT";
    if (/PENALT|SHOOTOUT/.test(m.name)) return "Pens";
    const plain = /^(\d+)'$/.exec(m.clock || "");
    if (!plain) return m.clock || "Live";
    const cap = m.period <= 1 ? 45 : m.period === 2 ? 90 : 120;
    const min = +plain[1] + Math.max(0, Math.floor((now - (m.at || now)) / MIN));
    return min > cap ? cap + "+'" : min + "'";
  }

  // under a finished score: "FT", "Yesterday", "Tue · PEN"
  function resultSub(m, now) {
    const day = localDay(m.start) === localDay(now) ? "FT" : dayLabel(m.start, now);
    const how = /PEN/.test(m.name) ? "PEN" : /AET|EXTRA/.test(m.name) ? "AET" : "";
    if (!how) return day;
    return day === "FT" ? how : day + " · " + how;
  }

  function ageText(ms) {
    const m = Math.floor(ms / MIN);
    if (m < 1) return "just now";
    if (m < 60) return m + " min ago";
    const h = Math.floor(m / 60);
    return h < 24 ? h + " h ago" : Math.floor(h / 24) + " d ago";
  }

  // Three letters for the compact layout. ESPN gives one; otherwise "Man City" -> MCI, "Real Madrid" -> RMA.
  function abbr(team) {
    if (team && team.ab) return team.ab.slice(0, 4).toUpperCase();
    const words = String(team && team.name || "").replace(/[^A-Za-z0-9 ]+/g, "").split(/\s+/).filter(w => w && !/^(fc|afc|cf|sc|ac|club)$/i.test(w));
    if (!words.length) return "???";
    let out;
    if (words.length === 1) out = words[0].slice(0, 3);
    else if (words.length === 2) out = words[0][0] + words[1].slice(0, 2);
    else out = words.slice(0, 3).map(w => w[0]).join("");
    return out.toUpperCase();
  }

  // A steady colour per team for the crest circle.
  const crestHue = (id) => (Math.abs(parseInt(id, 10) || 0) * 47) % 360;

  // The saved cache comes from disk: repair it or drop it.
  function normalizeCache(c) {
    if (!c || typeof c !== "object" || !Number.isFinite(c.fetchedAt) || !c.matches || typeof c.matches !== "object") return null;
    const matches = {};
    for (const m of Object.values(c.matches).slice(0, MAX_CACHE)) {
      if (m && typeof m === "object" && idOk(String(m.id)) && m.h && m.a && m.league && slugOk(m.league.slug) && Number.isFinite(m.start) && ["pre", "in", "post"].includes(m.state)) matches[m.id] = m;
    }
    const teams = {}, leagues = {};
    for (const [id, t] of Object.entries(c.teams && typeof c.teams === "object" ? c.teams : {})) {
      if (idOk(id) && t && Number.isFinite(t.sAt) && Number.isFinite(t.fAt)) teams[id] = { sAt: t.sAt, fAt: t.fAt };
    }
    for (const [slug, l] of Object.entries(c.leagues && typeof c.leagues === "object" ? c.leagues : {})) {
      if (!slugOk(slug) || !l || !Number.isFinite(l.at)) continue;
      const cal = (Array.isArray(l.cal) ? l.cal : []).filter(k => typeof k === "string" && /^\d{4}-\d{2}-\d{2}$/.test(k)).slice(0, 500);
      const days = {};
      for (const [k, at] of Object.entries(l.days && typeof l.days === "object" ? l.days : {})) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Number.isFinite(at)) days[k] = at;
      leagues[slug] = { at: l.at, cal, days };
    }
    return { fetchedAt: c.fetchedAt, liveAt: Number.isFinite(c.liveAt) ? c.liveAt : 0, matches, teams, leagues };
  }

  root.FootballShared = {
    LAYOUT_WIDTH_REM, LEAGUES, MAX_FAVS, UPCOMING_SHOWN, DEFAULTS,
    merge, settingsKey, fetchKey, hasFavs,
    scheduleUrl, fixturesUrl, scoreboardUrl, teamSearchUrl, searchQuery,
    apiError, parseEvent, parseEvents, parseCalendar, parseTeamSearch, leagueName,
    dayKey, isFavTeam, isFav, phaseAt, favMatches, pickResults, pickUpcoming,
    emptyCache, putMatches, prune, storeTeam, storeLeagueToday, storeLeagueDay,
    wantedDays, liveSlugs, dueTasks, applyLive, markAllDue, retryDelayMs, nextDelayMs, diffEvents,
    timeLabel, dayLabel, liveLabel, resultSub, ageText, abbr, crestHue, pad2,
    normalizeCache
  };
  if (typeof module !== "undefined") module.exports = root.FootballShared;
})(typeof window !== "undefined" ? window : globalThis);
