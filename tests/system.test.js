"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers");

load("common.js");
const Sys = load("system-shared.js");

test("merge validates the LibreHardwareMonitor port", () => {
  assert.equal(Sys.merge({ lhmPort: "9000" }).lhmPort, 9000);
  assert.equal(Sys.merge({ lhmPort: 80 }).lhmPort, 8085, "privileged ports are rejected");
  assert.equal(Sys.merge({ lhmPort: 70000 }).lhmPort, 8085);
  assert.equal(Sys.merge({ lhmPort: "abc" }).lhmPort, 8085);
});

test("merge clamps refresh and warning temperature", () => {
  const S = Sys.merge({ refreshSec: 0, warnTemp: 300, tempUnit: "K" });
  assert.equal(S.refreshSec, 1);
  assert.equal(S.warnTemp, 110);
  assert.equal(S.tempUnit, "C");
});

test("pollKey changes only for settings that need a new polling loop", () => {
  const a = Sys.merge({});
  assert.equal(Sys.pollKey(a), Sys.pollKey(Sys.merge({ theme: "dark" })));
  assert.notEqual(Sys.pollKey(a), Sys.pollKey(Sys.merge({ refreshSec: 5 })));
  assert.notEqual(Sys.pollKey(a), Sys.pollKey(Sys.merge({ lhmPort: 9000 })));
});

test("toUnit converts and rounds", () => {
  assert.equal(Sys.toUnit(100, "F"), 212);
  assert.equal(Sys.toUnit(36.6, "C"), 37);
});

test("severity thresholds", () => {
  assert.deepEqual([84, 85, 94, 95].map(Sys.usageSeverity), ["ok", "warn", "warn", "hot"]);
  assert.deepEqual([79, 80, 89, 90].map(c => Sys.tempSeverity(c, 80)), ["ok", "warn", "warn", "hot"]);
});

test("pushHistory keeps the newest HISTORY samples", () => {
  const arr = [];
  for (let i = 0; i < Sys.HISTORY + 5; i++) Sys.pushHistory(arr, i);
  assert.equal(arr.length, Sys.HISTORY);
  assert.equal(arr[arr.length - 1], Sys.HISTORY + 4);
});

test("sparkline enters from the right and clamps values", () => {
  assert.deepEqual(Sys.sparkline([]), { line: "", fill: "" });
  const { line, fill } = Sys.sparkline([0, 150]);
  assert.match(line, /^M97\.4,22\.5 L100,1\.5$/);
  assert.ok(fill.endsWith("Z"));
});

test("cleanCpuName strips marketing text", () => {
  assert.equal(Sys.cleanCpuName("AMD Ryzen 7 5800H with Radeon Graphics"), "AMD Ryzen 7 5800H");
  assert.equal(Sys.cleanCpuName("Intel(R) Core(TM) i7-9750H CPU @ 2.60GHz"), "Intel Core i7-9750H");
  assert.equal(Sys.cleanCpuName("AMD Ryzen 9 5900X 12-Core Processor"), "AMD Ryzen 9 5900X");
  assert.equal(Sys.cleanCpuName(null), "");
});

test("tempHint waits for the sampler, then explains", () => {
  assert.equal(Sys.tempHint("lhm", 10), "");
  assert.equal(Sys.tempHint("none", 1), "");
  assert.match(Sys.tempHint("acpi", 3), /Windows sensor/);
  assert.match(Sys.tempHint("none", 3), /No temperature sensors/);
});
