"use strict";
// Offline tests for the dependency guard's pure logic (command parsing, lookalikes, version choice, lockfile parsing).
// Registry and OSV lookups are not exercised here; see SECURITY.md for the manual smoke check.
const test = require("node:test");
const assert = require("node:assert/strict");
const g = require("../.claude/hooks/dep-guard.js");

const NOW = Date.parse("2026-12-01T12:00:00Z");
const OK_BEFORE = "--before=2026-11-24";
const plan = (cmd) => g.parseCommand(cmd, undefined, NOW);

test("npm install with a name queues a registry check", () => {
  const p = plan(`npm install left-pad@1.3.0 ${OK_BEFORE}`);
  assert.deepEqual(p.blocks, []);
  assert.equal(p.checks.length, 1);
  assert.equal(p.checks[0].name, "left-pad");
  assert.equal(p.checks[0].spec, "1.3.0");
});

test("scoped packages split name and version correctly", () => {
  const p = plan(`npm i @tauri-apps/api@2.1.0 ${OK_BEFORE}`);
  assert.equal(p.checks[0].name, "@tauri-apps/api");
  assert.equal(p.checks[0].spec, "2.1.0");
  assert.equal(plan(`npm i @tauri-apps/api ${OK_BEFORE}`).checks[0].spec, "");
});

test("npm install without --before is blocked and the message names a valid date", () => {
  const p = plan("npm install chalk@5.3.0");
  assert.match(p.blocks.join("\n"), /--before=2026-11-24/);
});

test("a --before date inside the cooldown is blocked", () => {
  assert.equal(plan("npm install chalk@5.3.0 --before=2026-11-30").blocks.length, 1);
  assert.equal(plan("npm install chalk@5.3.0 --before 2026-11-20").blocks.length, 0);
});

test("plain npm install / npm ci pass; install with no packages only warns", () => {
  assert.deepEqual(plan("npm ci").blocks, []);
  const p = plan("npm install");
  assert.deepEqual(p.blocks, []);
  assert.equal(p.warns.length, 1);
});

test("non-registry sources are blocked", () => {
  for (const spec of ["github:user/repo", "user/repo", "https://x.test/p.tgz", "./local", "git+https://x.test/r.git", "alias@npm:other@1.0.0"]) {
    assert.ok(plan(`npm install ${spec} ${OK_BEFORE}`).blocks.some((b) => /registry checks/.test(b)), spec);
  }
});

test("foreign registries and re-enabled scripts are blocked", () => {
  assert.ok(plan(`npm i chalk@5.3.0 ${OK_BEFORE} --registry=https://evil.test/`).blocks.length);
  assert.ok(plan(`npm i chalk@5.3.0 ${OK_BEFORE} --registry https://evil.test/`).blocks.length);
  assert.deepEqual(plan(`npm i chalk@5.3.0 ${OK_BEFORE} --registry https://registry.npmjs.org`).blocks, []);
  assert.ok(plan(`npm i chalk@5.3.0 ${OK_BEFORE} --ignore-scripts=false`).blocks.length);
});

test("npm update and audit fix are blocked", () => {
  assert.equal(plan("npm update").blocks.length, 1);
  assert.equal(plan("npm audit fix").blocks.length, 1);
  assert.deepEqual(plan("npm audit").blocks, []);
});

test("npx and npm exec check the package they would download", () => {
  assert.equal(plan(`npx cowsay ${OK_BEFORE}`).checks[0].name, "cowsay");
  assert.equal(plan("npx cowsay").blocks.length, 0, "npx has no install-time --before gate, the package itself is vetted");
  assert.equal(plan(`npm exec --package=cowsay@1.6.0 -- cowsay hi`).checks[0].name, "cowsay");
});

test("commands inside chains and shell wrappers are found", () => {
  assert.equal(plan(`cd app && npm install chalk@5.3.0 ${OK_BEFORE}`).checks.length, 1);
  assert.equal(plan(`bash -c "npm install chalk@5.3.0 ${OK_BEFORE}"`).checks.length, 1);
  assert.equal(plan(`FOO=1 npm.cmd install chalk@5.3.0 ${OK_BEFORE}`).checks.length, 1);
});

test("cargo add and install", () => {
  const p = plan("cargo add serde@=1.0.200 --features derive");
  assert.deepEqual(p.checks.map((c) => [c.eco, c.name, c.spec]), [["cargo", "serde", "=1.0.200"]]);
  assert.ok(plan("cargo add foo --git https://x.test/foo").blocks.length);
  assert.ok(plan("cargo install ripgrep").blocks.length, "needs --locked");
  assert.deepEqual(plan("cargo install ripgrep --locked").blocks, []);
  assert.deepEqual(plan("cargo install --list").checks, []);
});

test("cargo update needs --precise", () => {
  assert.equal(plan("cargo update").blocks.length, 1);
  assert.deepEqual(plan("cargo update -p serde --precise 1.0.200").blocks, []);
  assert.deepEqual(plan("cargo test").blocks, []);
});

test("pip, uv, yarn, pnpm are blocked because the project uses npm and no Python", () => {
  for (const c of ["pip install requests", "pip3 install -r r.txt", "python -m pip install x", "uv add x", "pipx install x", "yarn add x", "pnpm install", "bun add x"]) {
    assert.equal(plan(c).blocks.length, 1, c);
  }
  assert.deepEqual(plan("python script.py").blocks, []);
});

test("unrelated commands are ignored", () => {
  const p = plan("git status && node --test tests/weather.test.js");
  assert.deepEqual([p.checks, p.blocks, p.warns], [[], [], []]);
});

test("lookalike names are caught, genuine ones are not", () => {
  assert.equal(g.lookalike("npm", "lodsh"), "lodash");
  assert.equal(g.lookalike("npm", "express-js"), null, "two or more edits away");
  assert.equal(g.lookalike("npm", "cross_env"), "cross-env", "separator-only difference");
  assert.equal(g.lookalike("npm", "lodash"), null);
  assert.equal(g.lookalike("cargo", "serde_jsom"), "serde_json");
  assert.equal(g.lookalike("cargo", "log"), null, "short names are not compared");
});

const day = (n) => NOW - n * 86400000;
const info = {
  latest: "3.0.0",
  versions: [
    { num: "1.0.0", at: day(400) },
    { num: "2.0.0", at: day(30) },
    { num: "3.0.0-beta.1", at: day(10) },
    { num: "2.1.0", at: day(9) },
    { num: "3.0.0", at: day(2) },
  ],
};

test("pickVersion: latest, exact, ranges, and a cutoff", () => {
  assert.equal(g.pickVersion("npm", info, "", null).num, "3.0.0");
  assert.equal(g.pickVersion("npm", info, "latest", null).num, "3.0.0");
  assert.equal(g.pickVersion("npm", info, "1.0.0", null).num, "1.0.0");
  assert.equal(g.pickVersion("npm", info, "9.9.9", null), null);
  assert.equal(g.pickVersion("npm", info, "^2.0.0", null), undefined, "ranges are rejected");
  assert.equal(g.pickVersion("npm", info, "next", null), undefined, "tags other than latest are rejected");
  assert.equal(g.pickVersion("npm", info, "", day(7)).num, "2.1.0", "newest stable before the cutoff, skipping prereleases");
});

test("pickVersion for cargo: =x.y.z pins, anything else takes the newest release", () => {
  assert.equal(g.pickVersion("cargo", info, "=2.0.0", null).num, "2.0.0");
  assert.equal(g.pickVersion("cargo", info, "2", null).num, "3.0.0");
  assert.equal(g.pickVersion("cargo", info, "", null).num, "3.0.0");
});

test("newestStable skips prereleases and yanked versions", () => {
  const v = [{ num: "1.0.0", at: 1 }, { num: "1.1.0", at: 3, yanked: true }, { num: "2.0.0-rc.1", at: 4 }];
  assert.equal(g.newestStable(v).num, "1.0.0");
  assert.equal(g.newestStable([]), null);
});

test("package-lock parsing flags foreign sources and missing integrity", () => {
  const good = JSON.stringify({ packages: { "": { name: "x" }, "node_modules/a": { version: "1.0.0", resolved: "https://registry.npmjs.org/a/-/a-1.0.0.tgz", integrity: "sha512-x" }, "node_modules/@s/b": { version: "2.0.0", resolved: "https://registry.npmjs.org/@s/b/-/b-2.0.0.tgz", integrity: "sha512-y" }, "node_modules/l": { link: true, resolved: "../l" } } });
  const r = g.parseNpmLock(good);
  assert.deepEqual(r.entries.map((e) => `${e.name}@${e.version}`), ["a@1.0.0", "@s/b@2.0.0"]);
  assert.deepEqual(r.problems, []);

  const bad = JSON.stringify({ packages: { "node_modules/a": { version: "1.0.0", resolved: "https://evil.test/a.tgz", integrity: "sha512-x" }, "node_modules/b": { version: "1.0.0", resolved: "https://registry.npmjs.org/b/-/b-1.0.0.tgz" } } });
  assert.equal(g.parseNpmLock(bad).problems.length, 2);
});

test("Cargo.lock parsing skips workspace crates and flags git sources and missing checksums", () => {
  const text = [
    'version = 4', '',
    '[[package]]', 'name = "deskly"', 'version = "0.1.0"', '',
    '[[package]]', 'name = "serde"', 'version = "1.0.200"', 'source = "registry+https://github.com/rust-lang/crates.io-index"', 'checksum = "abc"', '',
    '[[package]]', 'name = "evil"', 'version = "0.1.0"', 'source = "git+https://x.test/evil#abc"', '',
    '[[package]]', 'name = "nosum"', 'version = "1.0.0"', 'source = "registry+https://github.com/rust-lang/crates.io-index"', '',
  ].join("\n");
  const r = g.parseCargoLock(text);
  assert.deepEqual(r.entries.map((e) => e.name), ["serde", "evil", "nosum"]);
  assert.equal(r.problems.length, 2);
});
