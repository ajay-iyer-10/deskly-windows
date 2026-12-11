"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers");

load("common.js");
const F = load("football-shared.js");

const MIN = 60e3, HOUR = 3600e3, DAY = 86400e3;
const NOW = Date.UTC(2026, 11, 12, 18, 0, 0);       // Sat 12 Dec 2026, 18:00 UTC

const ARS = { id: "359", name: "Arsenal", ab: "ARS" }, TOT = { id: "367", name: "Spurs", ab: "TOT" };
const CHE = { id: "363", name: "Chelsea", ab: "CHE" }, RMA = { id: "86", name: "Real Madrid", ab: "RMA" };
const PL = { slug: "eng.1", name: "Premier League" }, UCL = { slug: "uefa.champions", name: "Champions League" };

// Trimmed from site.api.espn.com team schedule / scoreboard answers (2026).
function raw(id, home, away, startMs, state, name, hg, ag, extra) {
  const ev = {
    id: String(id), date: new Date(startMs).toISOString().replace(/:\d\d\.\d{3}Z$/, "Z"),
    league: { slug: "eng.1", name: "English Premier League" },
    competitions: [{
      competitors: [
        { homeAway: "home", score: hg == null ? undefined : { value: hg, displayValue: String(hg) }, team: { id: home.id, shortDisplayName: home.name, displayName: home.name + " FC", abbreviation: home.ab } },
        { homeAway: "away", score: ag == null ? undefined : { value: ag, displayValue: String(ag) }, team: { id: away.id, shortDisplayName: away.name, displayName: away.name + " FC", abbreviation: away.ab } }
      ],
      status: { displayClock: "90'+4'", period: 2, type: { state, name, shortDetail: "FT" } }
    }]
  };
  return Object.assign(ev, extra);
}
// a model as stored in the cache
const match = (id, home, away, league, start, state, hg, ag, extra) => Object.assign({
  id: String(id), start, state, name: state === "pre" ? "STATUS_SCHEDULED" : state === "post" ? "STATUS_FULL_TIME" : "STATUS_IN_PROGRESS",
  clock: "", period: 0, league, h: home, a: away, hg: hg == null ? null : hg, ag: ag == null ? null : ag, at: NOW
}, extra);

const S = (over) => F.merge(over);
const cacheOf = (matches, extra) => Object.assign(F.emptyCache(), { fetchedAt: NOW, matches: Object.fromEntries(matches.map(m => [m.id, m])) }, extra);

// ---------- merge ----------
test("defaults: nothing is chosen for the user", () => {
  const D = F.merge({});
  assert.equal(D.layout, "full");
  assert.deepEqual(D.favTeams, []);
  assert.deepEqual(D.favLeagues, []);
  assert.equal(D.refreshMin, 30);
  assert.equal(D.liveUpdates, true);
  assert.equal(D.alertGoals, true);
  assert.equal(D.alertKickoff, false);
  assert.equal(F.hasFavs(D), false);
});

test("merge survives garbage", () => {
  for (const g of [undefined, null, 42, "x", [], { layout: 7 }, { refreshMin: "soon" }, { favTeams: "Arsenal" }, { favLeagues: [null, 4, { slug: "../x" }] }]) {
    const D = F.merge(g);
    assert.ok(F.LAYOUT_WIDTH_REM[D.layout]);
    assert.ok(D.refreshMin >= 15 && D.refreshMin <= 240);
    assert.ok(Array.isArray(D.favTeams) && Array.isArray(D.favLeagues));
  }
});

test("choices and numbers clamp", () => {
  assert.equal(F.merge({ layout: "huge" }).layout, "full");
  assert.equal(F.merge({ layout: "toString" }).layout, "full");
  assert.equal(F.merge({ layout: "compact" }).layout, "compact");
  assert.equal(F.merge({ refreshMin: 1 }).refreshMin, 15);
  assert.equal(F.merge({ refreshMin: 9999 }).refreshMin, 240);
});

test("favourite teams are cleaned, de-duplicated and capped", () => {
  const D = F.merge({ favTeams: [{ id: 359, name: " Arsenal ", league: "eng.1" }, { id: "359", name: "Dupe" }, { id: "x1", name: "Bad" }, { id: "5", name: "" }, "x", { id: "7", name: "T", league: "no way!" }] });
  assert.deepEqual(D.favTeams, [{ id: "359", name: "Arsenal", league: "eng.1" }, { id: "7", name: "T", league: "" }]);
  const many = Array.from({ length: 20 }, (_, i) => ({ id: String(i + 1), name: "T" + i }));
  assert.equal(F.merge({ favTeams: many }).favTeams.length, F.MAX_FAVS);
});

test("favourite leagues need a safe slug and a name", () => {
  const D = F.merge({ favLeagues: [{ slug: "eng.1", name: "Premier League" }, { slug: "eng.1", name: "Dupe" }, { slug: "../../x", name: "Evil" }, { slug: "ger.1", name: "" }] });
  assert.deepEqual(D.favLeagues, [{ slug: "eng.1", name: "Premier League" }]);
});

test("every built-in league is a valid favourite", () => {
  assert.ok(F.LEAGUES.length > 30);
  const slugs = F.LEAGUES.map(l => l.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  assert.equal(F.merge({ favLeagues: F.LEAGUES.slice(0, 8) }).favLeagues.length, 8);
  for (const l of F.LEAGUES) assert.equal(F.merge({ favLeagues: [l] }).favLeagues.length, 1, l.slug);
});

test("settingsKey ignores the cache; fetchKey tracks the favourites only", () => {
  const a = S({ cache: { x: 1 } }), b = S({ cache: { x: 2 } });
  assert.equal(F.settingsKey(a), F.settingsKey(b));
  assert.notEqual(F.settingsKey(a), F.settingsKey(S({ layout: "compact" })));
  assert.equal(F.fetchKey(a), F.fetchKey(S({ layout: "compact", hour12: true })));
  assert.notEqual(F.fetchKey(a), F.fetchKey(S({ favTeams: [{ id: "359", name: "Arsenal" }] })));
  assert.notEqual(F.fetchKey(a), F.fetchKey(S({ favLeagues: [{ slug: "eng.1", name: "PL" }] })));
});

// ---------- requests ----------
test("URLs ask for one team or one league at a time", () => {
  assert.equal(F.scheduleUrl("359"), "https://site.api.espn.com/apis/site/v2/sports/soccer/all/teams/359/schedule");
  assert.equal(F.fixturesUrl("359"), "https://site.api.espn.com/apis/site/v2/sports/soccer/all/teams/359/schedule?fixture=true");
  assert.equal(F.scoreboardUrl("eng.1"), "https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard");
  assert.equal(F.scoreboardUrl("eng.1", "2026-12-12"), "https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard?dates=20261212");
  assert.match(F.teamSearchUrl("Man City"), /query=Man%20City&limit=8&type=team&sport=soccer$/);
  assert.equal(F.searchQuery("  Réal!! Madrid  "), "Réal Madrid");
});

// ---------- parsing ----------
test("parseEvents builds the small model (schedule shape, score as an object)", () => {
  const [m] = F.parseEvents({ events: [raw(1, ARS, TOT, NOW, "post", "STATUS_FULL_TIME", 2, 1)] });
  assert.deepEqual(m, {
    id: "1", start: NOW, state: "post", name: "STATUS_FULL_TIME", clock: "90'+4'", period: 2,
    league: { slug: "eng.1", name: "English Premier League" },
    h: { id: "359", name: "Arsenal", ab: "ARS" }, a: { id: "367", name: "Spurs", ab: "TOT" }, hg: 2, ag: 1
  });
});

test("parseEvents accepts scores given as strings (scoreboard shape) and takes the league from the answer", () => {
  const ev = raw(2, ARS, TOT, NOW, "in", "STATUS_IN_PROGRESS", 0, 0);
  delete ev.league;
  ev.competitions[0].competitors[0].score = "3";
  ev.competitions[0].competitors[1].score = "1";
  const [m] = F.parseEvents({ leagues: [{ slug: "uefa.champions", name: "UEFA Champions League" }], events: [ev] });
  assert.equal(m.hg, 3);
  assert.equal(m.ag, 1);
  assert.deepEqual(m.league, { slug: "uefa.champions", name: "UEFA Champions League" });
});

test("a match that hasn't started has no score; unusable events are skipped", () => {
  const list = F.parseEvents({ events: [
    raw(1, ARS, TOT, NOW + DAY, "pre", "STATUS_SCHEDULED", 0, 0),
    null, { id: "9" }, raw("x", ARS, TOT, NOW, "post", "STATUS_FULL_TIME", 1, 0),
    raw(3, { id: "", name: "" }, TOT, NOW, "post", "STATUS_FULL_TIME", 1, 0),
    Object.assign(raw(4, ARS, TOT, NOW, "post", "STATUS_FULL_TIME", 1, 0), { date: "soon" })
  ] });
  assert.equal(list.length, 1);
  assert.equal(list[0].hg, null);
  assert.equal(list[0].state, "pre");
});

test("an empty or odd answer is not an error; an error answer is", () => {
  assert.deepEqual(F.parseEvents({}), []);
  assert.deepEqual(F.parseEvents({ events: "nope" }), []);
  assert.throws(() => F.parseEvents({ code: 400, message: "Failed to get events endpoint." }), /Failed to get events/);
  assert.throws(() => F.parseEvents(null), /No answer/);
});

test("parseCalendar lists matchdays from either shape", () => {
  assert.deepEqual(F.parseCalendar({ leagues: [{ calendar: ["2026-12-13T07:00Z", "2026-12-12T07:00Z", "2026-12-12T09:00Z", 5] }] }), ["2026-12-12", "2026-12-13"]);
  assert.deepEqual(F.parseCalendar({ leagues: [{ calendar: [{ label: "League", entries: [{ startDate: "2026-12-14T00:00Z" }] }] }] }), ["2026-12-14"]);
  assert.deepEqual(F.parseCalendar({}), []);
});

test("parseTeamSearch keeps teams and names the league when it knows it", () => {
  const out = F.parseTeamSearch({ items: [
    { id: "359", type: "team", displayName: "Arsenal", league: "eng.1" },
    { id: "4385", type: "team", displayName: "India", league: "afc.saff.championship" },
    { id: "1", type: "player", displayName: "Someone" }, { id: "x", type: "team", displayName: "Bad" }
  ] });
  assert.deepEqual(out, [
    { id: "359", name: "Arsenal", league: "eng.1", leagueName: "Premier League" },
    { id: "4385", name: "India", league: "afc.saff.championship", leagueName: "" }
  ]);
  assert.throws(() => F.parseTeamSearch({}), /Unexpected/);
});

// ---------- phases ----------
test("phaseAt", () => {
  const m = (state, start, name) => match(1, ARS, TOT, PL, start, state, 0, 0, name ? { name } : {});
  assert.equal(F.phaseAt(m("in", NOW - HOUR), NOW), "live");
  assert.equal(F.phaseAt(m("post", NOW - 5 * HOUR), NOW), "done");
  assert.equal(F.phaseAt(m("pre", NOW + HOUR), NOW), "soon");
  assert.equal(F.phaseAt(m("pre", NOW + HOUR, "STATUS_POSTPONED"), NOW), "off");
  assert.equal(F.phaseAt(m("post", NOW - HOUR, "STATUS_CANCELED"), NOW), "off");
  assert.equal(F.phaseAt(m("in", NOW - 6 * HOUR), NOW), "done", "stale live data is not trusted");
  assert.equal(F.phaseAt(m("pre", NOW - 6 * HOUR), NOW), "off", "a match that never started is dropped");
});

// ---------- favourites only ----------
test("only favourites are shown, however they got into the cache", () => {
  const c = cacheOf([match(1, ARS, TOT, PL, NOW, "pre"), match(2, CHE, RMA, UCL, NOW, "pre"), match(3, CHE, TOT, { slug: "eng.fa", name: "FA Cup" }, NOW, "pre")]);
  assert.deepEqual(F.favMatches(c, S()).map(m => m.id), [], "no favourites, nothing shown");
  assert.deepEqual(F.favMatches(c, S({ favTeams: [{ id: "359", name: "Arsenal" }] })).map(m => m.id), ["1"]);
  assert.deepEqual(F.favMatches(c, S({ favLeagues: [{ slug: "uefa.champions", name: "CL" }] })).map(m => m.id), ["2"]);
  assert.deepEqual(F.favMatches(c, S({ favTeams: [{ id: "367", name: "Spurs" }] })).map(m => m.id).sort(), ["1", "3"]);
});

test("pickResults: live first, then matches of favourite teams, then the newest", () => {
  const s = S({ favTeams: [{ id: "363", name: "Chelsea" }], favLeagues: [PL] });
  const list = [
    match(1, ARS, TOT, PL, NOW - 5 * HOUR, "post", 1, 0),
    match(2, CHE, TOT, PL, NOW - 30 * HOUR, "post", 0, 0),
    match(3, ARS, TOT, PL, NOW - 20 * HOUR, "post", 2, 2),
    match(4, ARS, TOT, PL, NOW - HOUR, "in", 1, 1),
    match(5, ARS, TOT, PL, NOW + HOUR, "pre")
  ];
  assert.deepEqual(F.pickResults(list, s, NOW).map(m => m.id), ["4", "2", "1", "3"]);
  assert.equal(F.pickResults(list, s, NOW, 2).length, 2);
});

test("pickUpcoming: your teams first, then the soonest; postponed matches are left out", () => {
  const s = S({ favTeams: [{ id: "363", name: "Chelsea" }], favLeagues: [PL] });
  const list = [
    match(1, ARS, TOT, PL, NOW + 2 * HOUR, "pre"),
    match(2, CHE, TOT, PL, NOW + 2 * DAY, "pre"),
    match(3, ARS, TOT, PL, NOW + HOUR, "pre"),
    match(4, ARS, TOT, PL, NOW + 3 * HOUR, "pre", null, null, { name: "STATUS_POSTPONED" }),
    match(5, ARS, TOT, PL, NOW - 5 * HOUR, "post", 1, 0),
    match(6, ARS, TOT, PL, NOW + 4 * HOUR, "pre")
  ];
  assert.deepEqual(F.pickUpcoming(list, s, NOW).map(m => m.id), ["2", "3", "1"]);
});

// ---------- cache ----------
test("putMatches keeps the newest copy and stamps when it was seen", () => {
  const c = F.putMatches(F.emptyCache(), [match(1, ARS, TOT, PL, NOW, "pre")], NOW);
  assert.equal(c.matches["1"].at, NOW);
  assert.equal(c.fetchedAt, NOW);
  const later = F.putMatches(c, [match(1, ARS, TOT, PL, NOW, "in", 1, 0)], NOW + MIN);
  assert.equal(later.matches["1"].state, "in");
  assert.equal(later.matches["1"].at, NOW + MIN);
  assert.equal(c.matches["1"].state, "pre", "the old cache is not changed");
});

test("prune drops non-favourites, old and far-off matches, and unused bookkeeping", () => {
  const s = S({ favTeams: [{ id: "359", name: "Arsenal" }] });
  const c = cacheOf([
    match(1, ARS, TOT, PL, NOW, "pre"), match(2, CHE, RMA, UCL, NOW, "pre"),
    match(3, ARS, TOT, PL, NOW - 30 * DAY, "post", 1, 0), match(4, ARS, TOT, PL, NOW + 90 * DAY, "pre")
  ], { teams: { "359": { sAt: 1, fAt: 1 }, "999": { sAt: 1, fAt: 1 } }, leagues: { "eng.1": { at: 1, cal: [], days: {} } } });
  const p = F.prune(c, s, NOW);
  assert.deepEqual(Object.keys(p.matches), ["1"]);
  assert.deepEqual(Object.keys(p.teams), ["359"]);
  assert.deepEqual(Object.keys(p.leagues), []);
});

test("normalizeCache repairs or drops what came from disk", () => {
  assert.equal(F.normalizeCache(null), null);
  assert.equal(F.normalizeCache({ fetchedAt: "x", matches: {} }), null);
  assert.equal(F.normalizeCache({ fetchedAt: 1, matches: 5 }), null);
  const ok = match(1, ARS, TOT, PL, NOW, "pre");
  const c = F.normalizeCache({
    fetchedAt: NOW, matches: { 1: ok, 2: { junk: true }, 3: null },
    teams: { "359": { sAt: 5, fAt: 6 }, "bad": { sAt: 1, fAt: 1 }, "7": "x" },
    leagues: { "eng.1": { at: 9, cal: ["2026-12-12", "nope"], days: { "2026-12-12": 4, "x": 1 } }, "../x": { at: 1 } }
  });
  assert.deepEqual(Object.keys(c.matches), ["1"]);
  assert.deepEqual(c.teams, { "359": { sAt: 5, fAt: 6 } });
  assert.deepEqual(c.leagues, { "eng.1": { at: 9, cal: ["2026-12-12"], days: { "2026-12-12": 4 } } });
  assert.equal(c.liveAt, 0);
});

// ---------- what to fetch ----------
test("no favourites: nothing is fetched", () => {
  assert.deepEqual(F.dueTasks(null, S(), NOW), []);
});

test("a new favourite team fetches only that team: results and fixtures", () => {
  const s = S({ favTeams: [{ id: "359", name: "Arsenal" }] });
  assert.deepEqual(F.dueTasks(null, s, NOW), [{ kind: "schedule", id: "359" }, { kind: "fixtures", id: "359" }]);
});

test("a team is fetched again after a few hours, not before", () => {
  const s = S({ favTeams: [{ id: "359", name: "Arsenal" }] });
  const c = cacheOf([], { teams: { "359": { sAt: NOW - 2 * HOUR, fAt: NOW - 2 * HOUR } } });
  assert.deepEqual(F.dueTasks(c, s, NOW), []);
  assert.deepEqual(F.dueTasks(c, s, NOW + 2 * HOUR).map(t => t.kind), ["schedule"], "results after 3 h, fixtures after 6 h");
  assert.deepEqual(F.dueTasks(c, s, NOW + 5 * HOUR).map(t => t.kind), ["schedule", "fixtures"]);
});

test("a favourite league: today first, then only the nearest matchdays", () => {
  const s = S({ favLeagues: [PL] });
  assert.deepEqual(F.dueTasks(null, s, NOW), [{ kind: "today", slug: "eng.1" }]);
  const cal = ["2026-11-28", "2026-12-05", "2026-12-06", "2026-12-12", "2026-12-13", "2026-12-20", "2026-12-27"];
  assert.deepEqual(F.wantedDays(cal, "2026-12-12"), ["2026-12-05", "2026-12-06", "2026-12-13", "2026-12-20"]);
  const c = cacheOf([], { leagues: { "eng.1": { at: NOW, cal, days: {} } } });
  assert.deepEqual(F.dueTasks(c, s, NOW).map(t => t.key), ["2026-12-05", "2026-12-06", "2026-12-13", "2026-12-20"]);
});

test("a finished matchday is fetched once more after the day is over, then never again", () => {
  const s = S({ favLeagues: [PL] });
  const cal = ["2026-12-05", "2026-12-12"];
  const day = (at) => cacheOf([], { leagues: { "eng.1": { at: NOW, cal, days: { "2026-12-05": at } } } });
  assert.equal(F.dueTasks(day(Date.UTC(2026, 11, 5, 20)), s, NOW).length, 1, "fetched on the day itself: look again");
  assert.equal(F.dueTasks(day(Date.UTC(2026, 11, 8)), s, NOW).length, 0, "fetched well after: final");
});

test("the league's today is re-checked every refreshMin", () => {
  const s = S({ favLeagues: [PL], refreshMin: 30 });
  const c = (age) => cacheOf([], { leagues: { "eng.1": { at: NOW - age, cal: [], days: {} } } });
  assert.deepEqual(F.dueTasks(c(20 * MIN), s, NOW), []);
  assert.deepEqual(F.dueTasks(c(31 * MIN), s, NOW), [{ kind: "today", slug: "eng.1" }]);
});

test("live check: a favourite in play (or about to start) gets its league checked every minute", () => {
  const s = S({ favTeams: [{ id: "359", name: "Arsenal" }] });
  const teams = { "359": { sAt: NOW, fAt: NOW } };
  const playing = cacheOf([match(1, ARS, TOT, PL, NOW - HOUR, "in", 0, 0)], { teams, liveAt: NOW - 70e3 });
  assert.deepEqual(F.liveSlugs(playing, s, NOW), ["eng.1"]);
  assert.deepEqual(F.dueTasks(playing, s, NOW), [{ kind: "live", slug: "eng.1" }]);
  const fresh = cacheOf([match(1, ARS, TOT, PL, NOW - HOUR, "in", 0, 0)], { teams, liveAt: NOW - 20e3 });
  assert.deepEqual(F.dueTasks(fresh, s, NOW), [], "checked 20 s ago");
  assert.deepEqual(F.liveSlugs(playing, S({ favTeams: s.favTeams, liveUpdates: false }), NOW), []);
  const about = cacheOf([match(1, ARS, TOT, PL, NOW + 60e3, "pre")], { teams });
  assert.deepEqual(F.liveSlugs(about, s, NOW), ["eng.1"]);
  const later = cacheOf([match(1, ARS, TOT, PL, NOW + HOUR, "pre")], { teams });
  assert.deepEqual(F.liveSlugs(later, s, NOW), []);
  const other = cacheOf([match(1, CHE, RMA, UCL, NOW - HOUR, "in", 0, 0)], { teams });
  assert.deepEqual(F.liveSlugs(other, s, NOW), [], "not a favourite");
});

test("applyLive updates scores, and a match that vanished from the live list sends its teams back for fresh results", () => {
  const s = S({ favTeams: [{ id: "359", name: "Arsenal" }] });
  const playing = match(1, ARS, TOT, PL, NOW - HOUR, "in", 1, 0);
  const c = cacheOf([playing], { teams: { "359": { sAt: NOW, fAt: NOW }, "367": { sAt: NOW, fAt: NOW } }, leagues: { "eng.1": { at: NOW, cal: ["2026-12-12"], days: { "2026-12-05": 1 } } } });
  const upd = F.applyLive(c, "eng.1", [Object.assign({}, playing, { hg: 2 })], NOW + 4 * MIN);
  assert.equal(upd.ended, false);
  assert.equal(upd.cache.matches["1"].hg, 2);
  assert.equal(upd.cache.liveAt, NOW + 4 * MIN);
  const gone = F.applyLive(c, "eng.1", [], NOW + 4 * MIN);
  assert.equal(gone.ended, true);
  assert.deepEqual(gone.cache.teams["359"], { sAt: 0, fAt: 0 });
  assert.equal(gone.cache.leagues["eng.1"].at, 0);
  assert.deepEqual(gone.cache.leagues["eng.1"].days, {});
  assert.deepEqual(F.dueTasks(gone.cache, s, NOW + 4 * MIN).map(t => t.kind).sort(), ["fixtures", "schedule"]);
});

test("markAllDue (the refresh button) makes everything due again", () => {
  const s = S({ favTeams: [{ id: "359", name: "Arsenal" }], favLeagues: [PL] });
  const c = cacheOf([], { teams: { "359": { sAt: NOW, fAt: NOW } }, leagues: { "eng.1": { at: NOW, cal: [], days: {} } } });
  assert.deepEqual(F.dueTasks(c, s, NOW), []);
  assert.deepEqual(F.dueTasks(F.markAllDue(c), s, NOW).map(t => t.kind).sort(), ["fixtures", "schedule", "today"]);
});

test("storeTeam and storeLeague record what was fetched", () => {
  let c = F.storeTeam(F.emptyCache(), "359", "schedule", [match(1, ARS, TOT, PL, NOW, "post", 1, 0)], NOW);
  assert.deepEqual(c.teams["359"], { sAt: NOW, fAt: 0 });
  c = F.storeTeam(c, "359", "fixtures", [], NOW + 1);
  assert.deepEqual(c.teams["359"], { sAt: NOW, fAt: NOW + 1 });
  c = F.storeLeagueToday(c, "eng.1", [], ["2026-12-12"], NOW);
  assert.deepEqual(c.leagues["eng.1"], { at: NOW, cal: ["2026-12-12"], days: {} });
  c = F.storeLeagueDay(c, "eng.1", "2026-12-05", [], NOW + 5);
  assert.deepEqual(c.leagues["eng.1"].days, { "2026-12-05": NOW + 5 });
  c = F.storeLeagueToday(c, "eng.1", [], [], NOW + 9);
  assert.deepEqual(c.leagues["eng.1"].cal, ["2026-12-12"], "an answer without a calendar keeps the one it had");
});

// ---------- delays ----------
test("retryDelayMs steps 1, 2, 5, then 10 minutes", () => {
  assert.deepEqual([1, 2, 3, 4, 9].map(F.retryDelayMs), [60e3, 120e3, 300e3, 600e3, 600e3]);
});

test("nextDelayMs: backs off after failures, polls while live, wakes for a kick-off", () => {
  const s = S({ favTeams: [{ id: "359", name: "Arsenal" }] });
  assert.equal(F.nextDelayMs(cacheOf([]), s, NOW, 0), 60e3);
  assert.equal(F.nextDelayMs(cacheOf([]), s, NOW, 2), 120e3);
  const live = cacheOf([match(1, ARS, TOT, PL, NOW - HOUR, "in", 0, 0)], { liveAt: NOW - 30e3 });
  assert.equal(F.nextDelayMs(live, s, NOW, 0), 30e3);
  const kickoff = cacheOf([match(1, ARS, TOT, PL, NOW + 40e3 + 60e3, "pre")]);
  assert.equal(F.nextDelayMs(kickoff, s, NOW, 0), 40e3, "wakes a minute before a kick-off");
  assert.equal(F.nextDelayMs(null, s, NOW, 0), 60e3);
});

// ---------- alerts ----------
test("diffEvents: goal, kick-off and full time for favourites", () => {
  const s = S({ favTeams: [{ id: "359", name: "Arsenal" }], alertKickoff: true });
  const ns = match(1, ARS, TOT, PL, NOW - MIN, "pre");
  const one = match(1, ARS, TOT, PL, NOW - MIN, "in", 0, 0, { clock: "1'", period: 1 });
  const goal = Object.assign({}, one, { hg: 1, clock: "12'" });
  const ft = Object.assign({}, goal, { state: "post", name: "STATUS_FULL_TIME" });

  const kick = F.diffEvents([ns], [one], s, NOW, NOW - 2 * MIN);
  assert.deepEqual(kick.map(e => e.title), ["Kick-off · Arsenal v Spurs"]);
  assert.equal(kick[0].source, "Football");

  const g = F.diffEvents([one], [goal], s, NOW, NOW - 2 * MIN);
  assert.equal(g.length, 1);
  assert.equal(g[0].title, "Goal · Arsenal 1–0 Spurs");
  assert.match(g[0].body, /Premier League · 12'/);

  assert.deepEqual(F.diffEvents([goal], [ft], s, NOW, NOW - 2 * MIN).map(e => e.title), ["Full time · Arsenal 1–0 Spurs"]);
  assert.deepEqual(F.diffEvents([goal], [goal], s, NOW, NOW - MIN), [], "no change, no alert");
});

test("diffEvents is quiet when it should be", () => {
  const playing = (hg) => match(1, ARS, TOT, PL, NOW - HOUR, "in", hg, 0, { clock: "50'", period: 2 });
  const fav = { favTeams: [{ id: "359", name: "Arsenal" }] };
  const run = (over, before, after, gap) => F.diffEvents([before], [after], S(Object.assign({}, fav, over)), NOW, NOW - (gap == null ? MIN : gap));
  assert.equal(run({}, playing(0), playing(1)).length, 1);
  assert.deepEqual(run({ alerts: false }, playing(0), playing(1)), []);
  assert.deepEqual(run({ alertGoals: false }, playing(0), playing(1)), []);
  assert.deepEqual(run({ favTeams: [{ id: "363", name: "Chelsea" }] }, playing(0), playing(1)), [], "not a favourite");
  assert.deepEqual(F.diffEvents([playing(0)], [playing(1)], S(), NOW, NOW - MIN), [], "no favourites, no alerts");
  assert.deepEqual(run({}, playing(0), playing(1), 3 * HOUR), [], "old data after a restart");
  assert.deepEqual(F.diffEvents([playing(0)], [playing(1)], S(fav), NOW, NaN), []);
  assert.deepEqual(run({}, playing(2), playing(1)), [], "a goal disallowed by VAR");
  assert.deepEqual(F.diffEvents([], [playing(1)], S(fav), NOW, NOW - MIN), [], "a match it has not seen before");
  assert.equal(run({ favTeams: [], favLeagues: [PL] }, playing(0), playing(1)).length, 1, "a favourite league counts too");
});

// ---------- formatting ----------
test("abbr uses ESPN's, or makes one", () => {
  assert.equal(F.abbr({ name: "Arsenal", ab: "ARS" }), "ARS");
  assert.equal(F.abbr({ name: "Man City" }), "MCI");
  assert.equal(F.abbr({ name: "Real Madrid" }), "RMA");
  assert.equal(F.abbr({ name: "Paris Saint Germain" }), "PSG");
  assert.equal(F.abbr({ name: "Brighton FC" }), "BRI");
  assert.equal(F.abbr({ name: "" }), "???");
  assert.equal(F.abbr(null), "???");
});

test("crestHue is steady and in range", () => {
  assert.equal(F.crestHue("359"), F.crestHue("359"));
  for (const id of ["1", "359", "99999", "0", "x"]) assert.ok(F.crestHue(id) >= 0 && F.crestHue(id) < 360);
});

test("time and day labels", () => {
  const at = (d, h, mi = 0) => new Date(2026, 11, d, h, mi).getTime();
  const now = at(12, 18);
  assert.equal(F.timeLabel(at(12, 20, 15), false), "20:15");
  assert.equal(F.timeLabel(at(12, 20, 15), true), "8:15 PM");
  assert.equal(F.timeLabel(at(12, 0, 5), true), "12:05 AM");
  assert.equal(F.dayLabel(at(12, 21), now), "Today");
  assert.equal(F.dayLabel(at(13, 9), now), "Tomorrow");
  assert.equal(F.dayLabel(at(11, 20), now), "Yesterday");
  assert.equal(F.dayLabel(at(15, 9), now), "Tue");
});

test("liveLabel", () => {
  const m = (clock, period, name, at) => match(1, ARS, TOT, PL, NOW, "in", 0, 0, { clock, period, name: name || "STATUS_IN_PROGRESS", at: at == null ? NOW : at });
  assert.equal(F.liveLabel(m("30'", 1), NOW), "30'");
  assert.equal(F.liveLabel(m("30'", 1), NOW + 3 * MIN + 5000), "33'");
  assert.equal(F.liveLabel(m("44'", 1), NOW + 5 * MIN), "45+'");
  assert.equal(F.liveLabel(m("89'", 2), NOW + 5 * MIN), "90+'");
  assert.equal(F.liveLabel(m("45'", 1, "STATUS_HALFTIME"), NOW + 5 * MIN), "HT");
  assert.equal(F.liveLabel(m("120'", 4, "STATUS_SHOOTOUT"), NOW), "Pens");
  assert.equal(F.liveLabel(m("90'+3'", 2), NOW + 5 * MIN), "90'+3'", "stoppage time is shown as ESPN gives it");
  assert.equal(F.liveLabel(m("", 1), NOW), "Live");
});

test("resultSub", () => {
  const at = (d, h) => new Date(2026, 11, d, h).getTime();
  const m = (d, name) => match(1, ARS, TOT, PL, at(d, 15), "post", 1, 1, { name });
  assert.equal(F.resultSub(m(12, "STATUS_FULL_TIME"), at(12, 18)), "FT");
  assert.equal(F.resultSub(m(11, "STATUS_FULL_TIME"), at(12, 18)), "Yesterday");
  assert.equal(F.resultSub(m(12, "STATUS_FINAL_PEN"), at(12, 18)), "PEN");
  assert.equal(F.resultSub(m(9, "STATUS_FINAL_AET"), at(12, 18)), "Wed · AET");
});

test("ageText", () => {
  assert.equal(F.ageText(10e3), "just now");
  assert.equal(F.ageText(5 * MIN), "5 min ago");
  assert.equal(F.ageText(3 * HOUR), "3 h ago");
  assert.equal(F.ageText(2 * DAY), "2 d ago");
});
