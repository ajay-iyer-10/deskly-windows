"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const CK = require("../dist/shared/cricket-shared.js");

const HOUR = 3600e3, DAY = 86400e3;
const NOW = Date.parse("2026-12-12T12:00:00Z");
const iso = (ms) => new Date(ms).toISOString();

// one event in the shape of ESPN's header feed
function event(o) {
  o = Object.assign({ id: "1", start: NOW - HOUR, state: "in", status: "Live", cls: "T20", scores: ["", ""], teams: [["6", "India", "IND"], ["8", "Sri Lanka", "SL"]] }, o);
  return {
    id: o.id, date: iso(o.start), endDate: iso(o.end || o.start + DAY), title: o.title || "2nd T20I",
    class: { eventType: o.cls, generalClassCard: o.card || "" }, status: o.state,
    fullStatus: { summary: o.summary || "India need 27 runs", dayNumber: o.day || 0, type: { state: o.state, description: o.status } },
    competitors: o.teams.map((t, i) => ({ id: t[0], displayName: t[1], abbreviation: t[2], order: i + 1, score: o.scores[i], winner: o.winner === i }))
  };
}
const answer = (events, league) => ({ sports: [{ leagues: [Object.assign({ id: "24286", name: "Sri Lanka tour of India 2026/27", events }, league)] }] });
const match = (o, league) => CK.parseMatches(answer([event(o)], league))[0];
const india = { favTeams: [{ id: "6", name: "India" }] };
const S = CK.merge(india);
const cacheOf = (matches, at) => CK.putMatches(CK.emptyCache(), matches, at || NOW);

test("merge: garbage becomes usable settings", () => {
  for (const g of [undefined, null, 5, "x", [], { favTeams: "x", favSeries: [null, 3, {}], layout: "tall", refreshMin: "abc" }]) {
    const m = CK.merge(g);
    assert.equal(m.layout, "full");
    assert.equal(m.refreshMin, 30);
    assert.deepEqual(m.favTeams, []);
    assert.deepEqual(m.favSeries, []);
  }
});

test("merge: favourites are cleaned, deduplicated and capped", () => {
  const many = Array.from({ length: 12 }, (_, i) => ({ id: i + 1, name: " Team " + i }));
  const m = CK.merge({ favTeams: [{ id: "6", name: "India", extra: 1 }, { id: "6", name: "again" }, { id: "x", name: "bad" }, { id: "7", name: "" }], favSeries: many, refreshMin: 5 });
  assert.deepEqual(m.favTeams, [{ id: "6", name: "India" }]);
  assert.equal(m.favSeries.length, CK.MAX_FAVS);
  assert.deepEqual(m.favSeries[0], { id: "1", name: "Team 0" });
  assert.equal(m.refreshMin, 15);
});

test("settingsKey ignores the cache; fetchKey follows favourites only", () => {
  assert.equal(CK.settingsKey(S), CK.settingsKey(Object.assign({}, S, { cache: { a: 1 } })));
  assert.equal(CK.fetchKey(S), CK.fetchKey(CK.merge(Object.assign({ layout: "compact", fmtT20: false }, india))));
  assert.notEqual(CK.fetchKey(S), CK.fetchKey(CK.merge({})));
});

test("request URLs", () => {
  assert.equal(CK.monthUrl("t", "6", "202612"), "https://site.web.api.espn.com/apis/v2/scoreboard/header?sport=cricket&team=6&dates=202612");
  assert.match(CK.monthUrl("s", "8044", "202701"), /&league=8044&dates=202701$/);
  assert.match(CK.liveUrl("8044"), /&league=8044$/);
  assert.match(CK.teamSearchUrl("India &limit=999"), /query=India%20limit%20999&limit=8&type=team&sport=cricket$/);
});

test("parseMatches: the small model", () => {
  const m = match({ scores: ["142/4 (16.2/20 ov, target 169)", "168/7"], summary: "Moors won by an inns &amp; 43 runs", day: 1 });
  assert.equal(m.state, "in");
  assert.equal(m.fmt, "t20");
  assert.equal(m.series.name, "Sri Lanka tour of India");
  assert.equal(m.title, "2nd T20I");
  assert.equal(m.text, "Moors won by an inns & 43 runs");
  assert.deepEqual(m.t.map(t => [t.id, t.ab, t.score]), [["6", "IND", "142/4 (16.2/20 ov, target 169)"], ["8", "SL", "168/7"]]);
  assert.equal(match({ state: "pre", status: "Scheduled" }).text, "");
});

test("parseMatches: empty months are fine, errors are not", () => {
  assert.deepEqual(CK.parseMatches({ sports: [{ leagues: [] }] }), []);
  assert.deepEqual(CK.parseMatches({ sports: [{ leagues: [{ id: "8048", name: "Indian Premier League" }] }] }), []);
  assert.throws(() => CK.parseMatches({ code: 2502, detail: "http error: bad gateway" }), /bad gateway/);
  assert.throws(() => CK.parseMatches(null), /No answer/);
  assert.throws(() => CK.parseMatches({}), /Unexpected/);
  assert.deepEqual(CK.parseMatches(answer([null, {}, { id: "1", competitors: [] }])), []);
});

test("formatOf falls back to the class card when the type is blank", () => {
  assert.equal(CK.formatOf({ eventType: "Test" }), "test");
  assert.equal(CK.formatOf({ eventType: "ODI" }), "odi");
  assert.equal(CK.formatOf({ eventType: "", generalClassCard: "Women's T20" }), "t20");
  assert.equal(CK.formatOf({ eventType: "", generalClassCard: "First-class" }), "test");
  assert.equal(CK.formatOf(undefined), "other");
});

test("series list and team search", () => {
  const list = CK.parseSeriesList({ sports: [{ leagues: [{ id: "8044", name: "Big Bash League" }, { id: "24286", name: "Sri Lanka tour of India 2026/27" }, { id: "x", name: "bad" }] }] });
  assert.deepEqual(list, [{ id: "8044", name: "Big Bash League" }, { id: "24286", name: "Sri Lanka tour of India" }]);
  assert.deepEqual(CK.parseTeamSearch({ items: [{ type: "team", id: "335978", displayName: "Mumbai Indians" }, { type: "player", id: "1", displayName: "X" }] }), [{ id: "335978", name: "Mumbai Indians" }]);
  assert.throws(() => CK.parseTeamSearch({ code: 503 }));
  assert.deepEqual(CK.filterByName(CK.TEAMS, "mumbai").map(t => t.id), ["335978"]);
  assert.equal(CK.filterByName(CK.TEAMS, "").length, 8);
});

test("built-in picks have unique, valid ids", () => {
  for (const list of [CK.TEAMS, CK.SERIES]) {
    assert.equal(new Set(list.map(x => x.id)).size, list.length);
    assert.ok(list.every(x => /^\d{1,9}$/.test(x.id) && x.name));
  }
});

test("phaseAt", () => {
  assert.equal(CK.phaseAt(match({}), NOW), "live");
  assert.equal(CK.phaseAt(match({ state: "post", status: "Result" }), NOW), "done");
  assert.equal(CK.phaseAt(match({ state: "post", status: "Abandoned" }), NOW), "done");
  assert.equal(CK.phaseAt(match({ state: "pre", status: "Postponed" }), NOW), "off");
  assert.equal(CK.phaseAt(match({ state: "pre", status: "Scheduled", start: NOW + HOUR }), NOW), "soon");
  assert.equal(CK.phaseAt(match({ state: "pre", status: "Scheduled", start: NOW - 2 * DAY }), NOW), "off");
  assert.equal(CK.phaseAt(match({ start: NOW - 9 * DAY, end: NOW - 5 * DAY }), NOW), "done");
});

test("only favourites in a wanted format are picked", () => {
  const mine = match({ id: "1" });
  const other = match({ id: "2", teams: [["2", "Australia", "AUS"], ["5", "New Zealand", "NZ"]] });
  const test_ = match({ id: "3", cls: "Test" });
  const cache = cacheOf([mine, other, test_]);
  assert.deepEqual(CK.favMatches(cache, S).map(m => m.id).sort(), ["1", "3"]);
  assert.deepEqual(CK.favMatches(cache, CK.merge(Object.assign({ fmtTest: false }, india))).map(m => m.id), ["1"]);
  const bySeries = CK.merge({ favSeries: [{ id: "24286", name: "tour" }] });
  assert.equal(CK.favMatches(cache, bySeries).length, 3);
});

test("results: live first, then your teams, newest first; upcoming: your teams first", () => {
  const AUS = [["2", "Australia", "AUS"], ["5", "New Zealand", "NZ"]];
  const both = CK.merge({ favTeams: india.favTeams, favSeries: [{ id: "24286", name: "tour" }] });
  const rows = [
    match({ id: "1", state: "post", start: NOW - DAY, teams: AUS }), match({ id: "2", state: "post", start: NOW - 5 * DAY }),
    match({ id: "3", teams: AUS }), match({ id: "4", state: "pre", start: NOW + DAY, teams: AUS }),
    match({ id: "5", state: "pre", start: NOW + 3 * DAY })
  ];
  assert.deepEqual(CK.pickResults(rows, both, NOW).map(m => m.id), ["3", "2", "1"]);
  assert.deepEqual(CK.pickUpcoming(rows, both, NOW).map(m => m.id), ["5", "4"]);
});

test("monthsFor covers the days shown, this month first", () => {
  assert.deepEqual(CK.monthsFor(NOW), ["202612", "202611", "202701"]);
  assert.deepEqual(CK.monthsFor(Date.parse("2026-06-25T00:00:00Z")), ["202606", "202607", "202608"]);
});

test("dueTasks: months for each favourite, then only what has gone stale", () => {
  const two = CK.merge({ favTeams: india.favTeams, favSeries: [{ id: "8044", name: "BBL" }] });
  const first = CK.dueTasks(null, two, NOW);
  assert.equal(first.length, 6);
  assert.deepEqual(first[0], { kind: "month", type: "t", id: "6", month: "202612", key: "t:6|202612" });
  let cache = CK.emptyCache();
  for (const t of first) cache = CK.storeMonth(cache, t.key, [], NOW);
  assert.deepEqual(CK.dueTasks(cache, two, NOW + 60e3), []);
  assert.deepEqual(CK.dueTasks(cache, two, NOW + 31 * 60e3).map(t => t.month), ["202612", "202612"]);
  assert.deepEqual(CK.dueTasks(cache, two, NOW + 7 * HOUR).map(t => t.month), ["202612", "202612", "202701", "202701"]);
});

test("a finished month is fetched once", () => {
  const cache = CK.storeMonth(CK.emptyCache(), "t:6|202611", [], NOW);
  assert.ok(!CK.dueTasks(cache, S, NOW + 2 * DAY).some(t => t.month === "202611"));
});

test("a request that failed on its own waits before it is tried again", () => {
  const cache = CK.markFailed(CK.emptyCache(), ["t:6|202612"], NOW);
  assert.ok(!CK.dueTasks(cache, S, NOW + 60e3).some(t => t.key === "t:6|202612"));
  assert.ok(CK.dueTasks(cache, S, NOW + 11 * 60e3).some(t => t.key === "t:6|202612"));
  assert.deepEqual(CK.markAllDue(cache).failed, {});
});

test("live checks: every 20 seconds per series, not at stumps or when switched off", () => {
  const cache = cacheOf([match({})]);
  assert.deepEqual(CK.liveSeries(cache, S, NOW), ["24286"]);
  assert.ok(CK.dueTasks(cache, S, NOW).some(t => t.kind === "live" && t.series === "24286"));
  assert.ok(!CK.dueTasks(Object.assign({}, cache, { liveAt: NOW }), S, NOW + 1000).some(t => t.kind === "live"));
  assert.ok(CK.dueTasks(Object.assign({}, cache, { liveAt: NOW }), S, NOW + 20e3).some(t => t.kind === "live"));
  assert.equal(CK.nextDelayMs(Object.assign({}, cache, { liveAt: NOW }), S, NOW), 20e3);
  assert.deepEqual(CK.liveSeries(cacheOf([match({ cls: "Test", status: "Stumps" })]), S, NOW), []);
  assert.deepEqual(CK.liveSeries(cache, CK.merge(Object.assign({ liveUpdates: false }, india)), NOW), []);
});

test("applyLive: a match that leaves the list makes its month due again", () => {
  let cache = cacheOf([match({})]);
  cache = Object.assign({}, cache, { months: { "t:6|202612": NOW - 10 * 60e3, "s:24286|202612": NOW - 60e3 } });
  const still = CK.applyLive(cache, "24286", [match({ scores: ["1/0", ""] })], NOW);
  assert.equal(still.ended, false);
  assert.equal(still.cache.matches["1"].t[0].score, "1/0");
  const gone = CK.applyLive(cache, "24286", [], NOW);
  assert.equal(gone.ended, true);
  assert.ok(!("t:6|202612" in gone.cache.months));
  assert.ok("s:24286|202612" in gone.cache.months);        // fetched a minute ago: left alone
});

test("prune keeps favourites near today", () => {
  const cache = Object.assign(cacheOf([
    match({ id: "1" }), match({ id: "2", start: NOW - 30 * DAY, state: "post" }),
    match({ id: "3", teams: [["2", "Australia", "AUS"], ["5", "New Zealand", "NZ"]] })
  ]), { months: { "t:6|202612": NOW, "t:2|202612": NOW } });
  const out = CK.prune(cache, S, NOW);
  assert.deepEqual(Object.keys(out.matches), ["1"]);
  assert.deepEqual(Object.keys(out.months), ["t:6|202612"]);
});

test("refresh timing", () => {
  assert.equal(CK.nextDelayMs(CK.emptyCache(), S, NOW, 1), 60e3);
  assert.equal(CK.nextDelayMs(CK.emptyCache(), S, NOW, 9), 600e3);
  const soon = cacheOf([match({ state: "pre", start: NOW + 100e3 })]);
  assert.equal(CK.nextDelayMs(soon, S, NOW, 0), 40e3);
});

test("scores and wickets", () => {
  assert.deepEqual(CK.splitScore("80/6 (14.4/20 ov, target 108)"), { main: "80/6", overs: "14.4" });
  assert.deepEqual(CK.splitScore("309 & 262/7d"), { main: "309 & 262/7d", overs: "" });
  assert.equal(CK.wickets(""), 0);
  assert.equal(CK.wickets("107/5"), 5);
  assert.equal(CK.wickets("159"), 10);
  assert.equal(CK.wickets("379 & 87/2 (31.3 ov)"), 12);
});

const titles = (before, after, settings) => CK.diffEvents([before], [after], settings || S, NOW, NOW - 60e3).map(n => n.title);

test("alerts: wickets, including the last one", () => {
  const at = (score) => match({ scores: [score, "168/7"] });
  assert.deepEqual(titles(at("142/3 (16/20 ov)"), at("142/4 (16.2/20 ov)")), ["Wicket · India 142/4 (16.2 ov)"]);
  assert.deepEqual(titles(at("142/3"), at("143/5")), ["2 wickets · India 143/5"]);
  assert.deepEqual(titles(at("152/9"), at("152 (19 ov)")), ["Wicket · India 152 all out (19 ov)"]);
  assert.deepEqual(titles(at("142/3"), at("149/3")), []);
  assert.deepEqual(titles(at("142/3"), at("142/4"), CK.merge(Object.assign({ alertWickets: false }, india))), []);
});

test("alerts: start, innings break and result", () => {
  const soon = match({ state: "pre", status: "Scheduled" }), live = match({ scores: ["0/0", ""] });
  assert.deepEqual(titles(soon, live), []);
  assert.deepEqual(titles(soon, live, CK.merge(Object.assign({ alertStart: true }, india))), ["Under way · India v Sri Lanka"]);
  const on = CK.merge(Object.assign({ alertBreak: true, alertResult: true, alertMilestones: false }, india));
  const first = match({ scores: ["168/7", ""] }), second = match({ scores: ["168/7", "0/0"] });
  assert.deepEqual(titles(first, second), []);     // off unless asked for
  assert.deepEqual(titles(first, second, on), ["Innings break · India v Sri Lanka"]);
  const brk = match({ scores: ["168/7", ""], status: "Innings break" });
  assert.deepEqual(titles(first, brk, on), ["Innings break · India v Sri Lanka"]);
  assert.deepEqual(titles(brk, second, on), []);
  const over = match({ state: "post", status: "Result", summary: "India won by 6 wkts", scores: ["168/7", "169/4"] });
  assert.deepEqual(titles(second, over, on), ["India won by 6 wkts"]);
});

test("alerts: none for others, when off, or after a long gap", () => {
  const a = match({ scores: ["1/0", ""] }), b = match({ scores: ["1/1", ""] });
  assert.equal(CK.diffEvents([a], [b], S, NOW, NOW - HOUR).length, 0);
  assert.equal(CK.diffEvents([a], [b], S, NOW, NaN).length, 0);
  assert.equal(CK.diffEvents([a], [b], CK.merge(Object.assign({ alerts: false }, india)), NOW, NOW).length, 0);
  assert.equal(CK.diffEvents([a], [b], CK.merge({ favTeams: [{ id: "2", name: "Australia" }] }), NOW, NOW).length, 0);
  assert.equal(CK.diffEvents([a], [b], S, NOW, NOW)[0].source, "Cricket");
});

test("labels", () => {
  const now = new Date(2026, 11, 12, 12).getTime();
  assert.equal(CK.dayLabel(now, now), "Today");
  assert.equal(CK.dayLabel(now + DAY, now), "Tomorrow");
  assert.equal(CK.dayLabel(now - DAY, now), "Yesterday");
  assert.equal(CK.dayLabel(new Date(2027, 0, 3, 12).getTime(), now), "3 Jan");
  assert.equal(CK.tagText(match({ cls: "Test", day: 4 }), NOW), "Day 4");
  assert.equal(CK.tagText(match({ cls: "Test", day: 3, status: "Stumps" }), NOW), "Day 3 · Stumps");
  assert.equal(CK.tagText(match({}), NOW), "Live");
  assert.equal(CK.upcomingLabel(match({ title: "3rd T20I" })), "3rd T20I");
  assert.equal(CK.upcomingLabel(match({ title: "1st Match" }, { name: "Big Bash League" })), "Big Bash League");
  assert.equal(CK.abbr({ name: "Mumbai Indians" }), "MI");
  assert.equal(CK.crestText({ ab: "SA-W" }), "SA");
});

test("normalizeCache repairs or drops a saved cache", () => {
  assert.equal(CK.normalizeCache(null), null);
  assert.equal(CK.normalizeCache({ fetchedAt: "x", matches: {} }), null);
  const good = match({});
  const out = CK.normalizeCache({ fetchedAt: NOW, matches: { 1: good, 2: { id: "2" }, 3: null }, months: { "t:6|202612": NOW, junk: 1 } });
  assert.deepEqual(Object.keys(out.matches), ["1"]);
  assert.deepEqual(out.months, { "t:6|202612": NOW });
  assert.deepEqual(out.failed, {});
});

test("a blank score from the feed keeps the last one", () => {
  const live = match({});
  const withScore = (m, a, b) => Object.assign({}, m, { state: "in", t: [Object.assign({}, m.t[0], { score: a }), Object.assign({}, m.t[1], { score: b })] });
  const scores = (cache) => cache.matches[live.id].t.map(t => t.score);
  const first = cacheOf([withScore(live, "80/1 (9 ov)", "")]);
  assert.deepEqual(scores(CK.putMatches(first, [withScore(live, "", "")], NOW + 1)), ["80/1 (9 ov)", ""]);
  assert.deepEqual(scores(CK.putMatches(first, [withScore(live, "86/1 (10 ov)", "")], NOW + 1)), ["86/1 (10 ov)", ""]);
  assert.deepEqual(scores(CK.putMatches(first, [Object.assign(withScore(live, "", ""), { state: "pre" })], NOW + 1)), ["", ""]);
});

test("an older score from a slower feed does not replace a newer one", () => {
  const live = match({});
  const at = (score, state) => Object.assign({}, live, { state: state || "in", t: [Object.assign({}, live.t[0], { score }), live.t[1]] });
  const after = (was, next, state) => CK.putMatches(cacheOf([at(was)]), [at(next, state)], NOW + 1).matches[live.id].t[0].score;
  assert.equal(after("12/2 (3.5/20 ov)", "5/1 (2.2/20 ov)"), "12/2 (3.5/20 ov)");
  assert.equal(after("12/2 (3.5/20 ov)", "11/2 (3.5/20 ov)"), "12/2 (3.5/20 ov)");
  assert.equal(after("12/2 (3.5/20 ov)", "12/2 (4/20 ov)"), "12/2 (4/20 ov)");
  assert.equal(after("250 & 40/1", "250"), "250 & 40/1");
  assert.equal(after("250", "250 & 4/0"), "250 & 4/0");
  assert.equal(after("12/2 (3.5/20 ov)", "11/2 (3.5/20 ov)", "post"), "11/2 (3.5/20 ov)");
});

test("the refresh button also makes the live check due", () => {
  assert.equal(CK.markAllDue(Object.assign(CK.emptyCache(), { liveAt: NOW })).liveAt, 0);
});

test("live checks slow to every 2 minutes during a break", () => {
  const checked = (matches) => Object.assign(cacheOf(matches), { liveAt: NOW });
  const due = (cache, after) => CK.dueTasks(cache, S, NOW + after).some(t => t.kind === "live");
  for (const status of ["Innings break", "Lunch", "Tea", "Rain delay", "Bad light"]) {
    const cache = checked([match({ status })]);
    assert.equal(due(cache, 20e3), false, status);
    assert.equal(due(cache, 120e3), true, status);
    assert.equal(CK.nextDelayMs(cache, S, NOW), 120e3, status);
  }
  assert.equal(due(checked([match({ status: "Drinks" })]), 20e3), true);
  assert.equal(due(checked([match({ status: "Innings break" }), match({ id: "2" })]), 20e3), true);   // another match is still on
});

const ball = (seq, type, extra) => Object.assign({
  sequence: seq, playType: { description: type }, over: { overs: 0.3 }, team: { displayName: "India" },
  innings: { runs: 62, totalRuns: 4, wickets: 1 }, batsman: { athlete: { displayName: "Batter" }, totalRuns: 20, runs: 1, faced: 15 },
  bowler: { athlete: { displayName: "Bowler" } }, dismissal: { dismissal: false }
}, extra);
const page = (items, pages) => CK.parseBalls({ commentary: { pageCount: pages || 1, items } });
const batted = (totalRuns, runs) => ({ batsman: { athlete: { displayName: "Batter" }, totalRuns, runs, faced: 30 } });
const wicket = { dismissal: { dismissal: true, type: "caught", batsman: { athlete: { displayName: "Opener" } },
  bowler: { athlete: { displayName: "Seamer" } }, fielder: { athlete: { displayName: "Gloves" }, isKeeper: true } } };

test("ball by ball: wickets and batters' milestones only", () => {
  const { balls } = page([ball(1, "four", batted(46, 4)), ball(2, "six", batted(52, 6)), ball(3, "run", batted(53, 1)),
    ball(4, "four", batted(101, 4)), ball(5, "out", wicket)]);
  const notes = CK.ballNotes(match({}), balls, S);
  assert.deepEqual(notes.map(n => n.title), ["50 · Batter", "100 · Batter", "Wicket · Opener"]);
  assert.equal(notes[0].body, "52 off 30 balls · India 62/1 (0.3 ov)");
  assert.equal(notes[2].body, "c †Gloves b Seamer · India 62/1 (0.3 ov)");
  assert.equal(CK.ballNotes(match({}), balls, CK.merge(Object.assign({ alertMilestones: false }, india))).length, 1);
  assert.equal(CK.ballNotes(match({}), balls, CK.merge(Object.assign({ alerts: false }, india))).length, 0);
});

test("a team passing 50, 100, ... is announced once", () => {
  const note = (a, b) => titles(match({ scores: [a, ""] }), match({ scores: [b, ""] }));
  assert.deepEqual(note("48/1 (6 ov)", "52/1 (6.1 ov)"), ["50 up · India"]);
  assert.deepEqual(note("52/1 (6.1 ov)", "58/1 (7 ov)"), []);
  assert.deepEqual(note("98/2 (11 ov)", "104/2 (11.1 ov)"), ["100 up · India"]);
  assert.deepEqual(note("", "52/1 (6.1 ov)"), []);
  assert.deepEqual(note("250 & 48/0", "250 & 50/0"), ["50 up · India"]);
});

test("ball by ball: how a batter got out", () => {
  const b = { fielder: "F", bowler: "B", keeper: false };
  const how = (type, extra) => CK.howOut(Object.assign({}, b, { how: type }, extra));
  assert.equal(how("bowled"), "b B");
  assert.equal(how("lbw"), "lbw b B");
  assert.equal(how("stumped"), "st F b B");
  assert.equal(how("run out"), "run out (F)");
  assert.equal(how("caught", { fielder: "B" }), "c & b B");
});

test("ball by ball: only balls bowled since the last check, across pages", async () => {
  const out = (seq) => ball(seq, "out", wicket);
  const pages = { 1: page([out(1)], 2), 2: page([out(2)], 2) };
  const asked = [];
  const get = async (p) => { asked.push(p); return pages[p]; };
  const first = await CK.followBalls(undefined, get, NOW);
  assert.deepEqual(first.balls, []);
  assert.deepEqual([first.state.page, first.state.seq], [2, 2]);
  pages[2] = page([out(2), out(3)], 3);
  pages[3] = page([out(4)], 3);
  const next = await CK.followBalls(first.state, get, NOW + 20e3);
  assert.deepEqual(next.balls.map(x => x.seq), [3, 4]);
  assert.deepEqual([next.state.page, next.state.seq], [3, 4]);
  assert.deepEqual((await CK.followBalls(next.state, get, NOW + DAY)).balls, []);   // too long ago: old news
  assert.equal((await CK.followBalls(undefined, async () => CK.parseBalls({}), NOW)).state, null);
});

test("wickets announced ball by ball are not announced again from the score", () => {
  const before = match({ scores: ["10/0 (1 ov)", ""] }), after = match({ scores: ["10/1 (1.1 ov)", ""] });
  assert.equal(CK.diffEvents([before], [after], S, NOW, NOW - 20e3).length, 1);
  assert.equal(CK.diffEvents([before], [after], S, NOW, NOW - 20e3, new Set([before.id])).length, 0);
});
