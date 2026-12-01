/* Loads the shared widget scripts in Node the same way the pages do: each file
   sets a global (WidgetCommon, ClockShared, ...) and also exports it. The
   registry reads those globals, so loadAll() requires them in page order. */
"use strict";
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const DIST = path.join(ROOT, "dist");
const SHARED = path.join(DIST, "shared");

const load = (file) => require(path.join(SHARED, file));

function loadAll() {
  const common = load("common.js");
  const shared = {};
  for (const f of fs.readdirSync(SHARED)) {
    if (f.endsWith("-shared.js")) shared[f.replace("-shared.js", "")] = load(f);
  }
  return { common, shared, registry: load("widget-registry.js") };
}

// The WIDGETS list in main.rs, read straight from the source: [{ id, url }]
function rustWidgets() {
  const src = fs.readFileSync(path.join(ROOT, "src-tauri", "src", "main.rs"), "utf8");
  const block = /const WIDGETS: &\[WidgetDef\] = &\[([\s\S]*?)\n\];/.exec(src);
  if (!block) throw new Error("WIDGETS list not found in main.rs");
  const out = [];
  const re = /id:\s*"([^"]+)"[\s\S]*?url:\s*"([^"]+)"/g;
  let m;
  while ((m = re.exec(block[1]))) out.push({ id: m[1], url: m[2] });
  return out;
}

const read = (rel) => fs.readFileSync(path.join(DIST, rel), "utf8");
const exists = (rel) => fs.existsSync(path.join(DIST, rel));

// Local-time epoch ms, so tests read like the calendar on the wall.
const at = (y, mo, d, h = 0, mi = 0, s = 0) => new Date(y, mo - 1, d, h, mi, s).getTime();

module.exports = { ROOT, DIST, SHARED, load, loadAll, rustWidgets, read, exists, at };
