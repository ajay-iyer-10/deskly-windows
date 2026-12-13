/* Wiring checks across Rust, the registry, the widget pages and the manager.
   These catch a half-added widget or a schema field that merge() would throw away. */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadAll, rustWidgets, read, exists } = require("./helpers");

const { common: C, registry } = loadAll();
const rust = rustWidgets();
const GARBAGE = [undefined, null, 42, "x", [], { layout: "nope", theme: 7, scale: "big", opacity: -5, font: "comic" }];

// every key a schema field reads or writes
function fieldKeys(f) {
  return [f.key, f.labelKey].concat(f.keys || []).filter(k => k != null);
}
const allFields = (w) => w.schema.flatMap(sec => sec.fields);

test("Rust WIDGETS and the registry list the same widgets", () => {
  assert.deepEqual(rust.map(w => w.id).sort(), registry.map(w => w.id).sort());
});

test("widget ids are unique and never 'main'", () => {
  const ids = rust.map(w => w.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(!ids.includes("main"));
});

test("the manager loads every *-shared.js before the registry", () => {
  const html = read("index.html");
  const reg = html.indexOf("shared/widget-registry.js");
  assert.ok(reg > 0, "index.html must load widget-registry.js");
  for (const w of registry) {
    const i = html.indexOf(`shared/${w.id}-shared.js`);
    assert.ok(i > 0 && i < reg, `index.html must load ${w.id}-shared.js before the registry`);
  }
});

for (const def of rust) {
  test(`${def.id}: page exists and boots with its own id`, () => {
    assert.equal(def.url, `widgets/${def.id}.html`);
    assert.ok(exists(def.url), `${def.url} is missing`);
    const html = read(def.url);
    assert.match(html, /href="\.\.\/shared\/widget\.css"/);
    assert.match(html, /href="\.\.\/shared\/widget-themes\.css"/);
    assert.match(html, /onTheme:\s*applyAppearance/, "repaint when the theme for all widgets changes");
    const common = html.indexOf('src="../shared/common.js"');
    const own = html.indexOf(`src="../shared/${def.id}-shared.js"`);
    assert.ok(common > 0 && own > common, "load common.js, then its own -shared.js");
    assert.match(html, new RegExp(`bootstrap\\(\\{\\s*id:\\s*"${def.id}"`));
    assert.match(html, /id="frame"/);
  });
}

for (const w of registry) {
  const D = w.merge({});

  test(`${w.id}: registry entry is complete`, () => {
    assert.equal(typeof w.name, "string");
    assert.equal(typeof w.description, "string");
    assert.equal(typeof w.merge, "function");
    assert.ok(Array.isArray(w.schema) && w.schema.length);
  });

  test(`${w.id}: merge() survives garbage and always returns full appearance`, () => {
    for (const g of GARBAGE) {
      const S = w.merge(g);
      for (const k of Object.keys(C.APPEARANCE_DEFAULTS)) assert.ok(k in S, `missing ${k}`);
      assert.ok(C.FONT_METRICS[C.fontOf(S)][S.fontWeight], "font/weight must have metrics");
    }
  });

  test(`${w.id}: merged settings are plain JSON and merge() is idempotent`, () => {
    assert.deepEqual(JSON.parse(JSON.stringify(D)), D);
    assert.deepEqual(w.merge(D), D);
  });

  test(`${w.id}: every schema key exists in the defaults`, () => {
    for (const f of allFields(w)) for (const k of fieldKeys(f)) assert.ok(k in D, `field key "${k}" not in defaults`);
  });

  test(`${w.id}: preserve keys exist in the defaults`, () => {
    for (const k of w.preserve || []) assert.ok(k in D, `preserve key "${k}" not in defaults`);
  });

  test(`${w.id}: every value the Customize panel can produce survives merge()`, () => {
    for (const f of allFields(w)) {
      if (f.type === "seg" || f.type === "select") {
        for (const o of f.options) assert.equal(w.merge({ [f.key]: o.v })[f.key], o.v, `${f.key}=${o.v}`);
      } else if (f.type === "toggle") {
        for (const v of [true, false]) assert.equal(w.merge({ [f.key]: v })[f.key], v, `${f.key}=${v}`);
      } else if (f.type === "range") {
        for (const v of [f.min, f.max]) assert.equal(w.merge({ [f.key]: v })[f.key], v, `${f.key}=${v}`);
      } else if (f.type === "color") {
        assert.equal(w.merge({ [f.key]: "#123abc" })[f.key], "#123abc");
        if (f.allowAuto) assert.equal(w.merge({ [f.key]: "auto" })[f.key], "auto");
      }
    }
  });

  test(`${w.id}: showIf/dimIf callbacks run against defaults`, () => {
    for (const sec of w.schema) {
      if (sec.dimIf) assert.equal(typeof sec.dimIf(D), "boolean");
      for (const f of sec.fields) if (f.showIf) assert.equal(typeof f.showIf(D), "boolean");
    }
  });
}

// the release workflow only compares the tag with tauri.conf.json
test("the app has the same version everywhere", () => {
  const file = (p) => require("node:fs").readFileSync(require("node:path").join(__dirname, "..", p), "utf8");
  const version = JSON.parse(file("src-tauri/tauri.conf.json")).version;
  assert.equal(JSON.parse(file("package.json")).version, version, "package.json");
  assert.equal(/^version = "([^"]+)"/m.exec(file("src-tauri/Cargo.toml"))[1], version, "src-tauri/Cargo.toml");
});
