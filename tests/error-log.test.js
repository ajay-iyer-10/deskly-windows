/* Page errors are passed to Rust's log (src-tauri/src/logging.rs). */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadAll } = require("./helpers");

const { common: C } = loadAll();

test("formatError: errors keep their stack, objects are readable", () => {
  const err = new Error("boom");
  assert.equal(C.formatError(["Deskly: failed:", err]), "Deskly: failed: " + err.stack);
  assert.equal(C.formatError([{ a: 1 }, null, undefined, 2]), '{"a":1} null undefined 2');
  const loop = {}; loop.self = loop;
  assert.equal(C.formatError([loop]), "[object Object]");
});

test("reportErrors sends console errors, thrown errors and rejections to log_error", () => {
  const sent = [], printed = [], on = {};
  const win = {
    console: { error: (...a) => printed.push(a) },
    addEventListener: (type, fn) => { on[type] = fn; },
    __TAURI__: { core: { invoke: (cmd, args) => { sent.push([cmd, args.message]); return Promise.resolve(); } } }
  };
  C.reportErrors(win);
  win.console.error("one", 2);
  on.error({ message: "two", filename: "a.js", lineno: 3 });
  on.unhandledrejection({ reason: "three" });
  assert.deepEqual(printed, [["one", 2]]);
  assert.deepEqual(sent, [
    ["log_error", "one 2"],
    ["log_error", "two at a.js:3"],
    ["log_error", "Unhandled rejection: three"]
  ]);
});

test("reportErrors: a failing log call never throws back into the page", () => {
  const win = {
    console: { error: () => {} },
    addEventListener: () => {},
    __TAURI__: { core: { invoke: () => { throw new Error("no IPC"); } } }
  };
  C.reportErrors(win);
  assert.doesNotThrow(() => win.console.error("x"));
});
