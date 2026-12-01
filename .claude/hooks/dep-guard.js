#!/usr/bin/env node
/* Dependency guard: stops compromised or suspicious npm packages and Rust crates from being installed.
   Policy and rationale live in SECURITY.md.

   Runs at two points:
   1. Before a package is installed
        - Claude Code PreToolUse on Bash (--claude): inspects `npm install/exec`, `npx`, `cargo add/install/update`
          and blocks pip/uv/yarn/pnpm. Exit 2 sends the reason back to Claude.
   2. Before a commit that touches a lockfile
        - git pre-commit (.githooks/pre-commit)         -> --lockfiles --staged

   Manual use:
     node .claude/hooks/dep-guard.js --lockfiles            check lockfile entries added since HEAD
     node .claude/hooks/dep-guard.js --lockfiles --all      check every locked package against OSV (npm run deps:check)

   Checks per package: it exists, is not a lookalike of a popular name, the version is older than the
   cooldown, is not yanked, has no OSV advisory (a malware advisory, MAL-*, can never be allowed),
   and is warned about when new, deprecated, tiny or without a repository.
   Reviewed exceptions go in .claude/hooks/dep-allowlist.json. Registry lookups failing blocks (fail closed). */
"use strict";
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..", "..");
const ALLOWLIST_FILE = path.join(__dirname, "dep-allowlist.json");
const COOLDOWN_DAYS = 7;
const NEW_PACKAGE_DAYS = 30;
const LOW_DOWNLOADS = { npm: 500, cargo: 1000 }; // npm: last week, crates.io: last 90 days
const DAY = 86400000;
const NPM_REGISTRY = "https://registry.npmjs.org/";
const CARGO_SOURCES = ["registry+https://github.com/rust-lang/crates.io-index", "sparse+https://index.crates.io/"];
const EXACT = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;

const POPULAR = {
  npm: ["react", "react-dom", "lodash", "express", "axios", "chalk", "commander", "moment", "typescript", "webpack", "vue", "jquery", "debug", "request", "async", "underscore", "uuid", "dotenv", "eslint", "prettier", "jest", "mocha", "next", "rxjs", "tslib", "semver", "glob", "yargs", "minimist", "colors", "cross-env", "body-parser", "cors", "mongoose", "bluebird", "inquirer", "ora", "rimraf", "mkdirp", "fs-extra", "node-fetch", "vite", "rollup", "esbuild", "@tauri-apps/api", "@tauri-apps/cli"],
  cargo: ["serde", "serde_json", "tokio", "rand", "clap", "regex", "anyhow", "thiserror", "reqwest", "syn", "quote", "log", "chrono", "itertools", "once_cell", "lazy_static", "bytes", "futures", "hyper", "tracing", "ureq", "sysinfo", "tauri", "tauri-build", "libc", "time", "url", "base64", "uuid", "env_logger", "rayon", "crossbeam", "parking_lot", "tempfile", "walkdir", "toml", "smallvec", "hashbrown", "indexmap", "num_cpus", "cc", "openssl", "rustls"],
};

// ---------- small helpers ----------
const ecoLabel = (eco) => (eco === "npm" ? "npm" : "cargo");
const keyOf = (eco, name, version) => `${eco}:${name}@${version}`;

function loadAllowlist() {
  try {
    const j = JSON.parse(fs.readFileSync(ALLOWLIST_FILE, "utf8"));
    return Object.fromEntries(Object.entries(j).filter(([k]) => !k.startsWith("_")));
  } catch { return {}; }
}

function levenshtein(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return d[a.length][b.length];
}

// Returns the popular package this name imitates, or null. Exact matches are not lookalikes.
function lookalike(eco, name) {
  const list = POPULAR[eco];
  if (list.includes(name) || name.length < 5) return null;
  const norm = (s) => s.replace(/[-_.]/g, "");
  return list.find((p) => p.length >= 5 && (norm(p) === norm(name) || levenshtein(p, name) === 1)) || null;
}

const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);

// ---------- command parsing ----------
const normBin = (t) => path.basename(t).replace(/\.(cmd|exe|ps1|bat)$/i, "").toLowerCase();
const SHELLS = new Set(["bash", "sh", "zsh", "cmd", "powershell", "pwsh"]);
const NPM_VALUE_FLAGS = new Set(["--registry", "--prefix", "-C", "--workspace", "-w", "--tag", "--userconfig", "--cache", "--omit", "--include", "--loglevel", "--before", "--save-prefix", "--install-strategy", "--package", "-p", "--call", "-c"]);
const CARGO_VALUE_FLAGS = new Set(["-F", "--features", "-p", "--package", "--rename", "--registry", "--git", "--branch", "--tag", "--rev", "--path", "--manifest-path", "--target", "--root", "--version", "--precise", "--profile", "-j", "--jobs"]);
const NON_REGISTRY = /^(?:git(?:\+\w+)?:|github:|gitlab:|bitbucket:|https?:|file:|link:|workspace:|npm:|[.~/])|\.(?:tgz|tar\.gz|tar)$|^[^@/\s]+\/[^@\s]+$/i;

function tokenize(seg) {
  const out = [];
  for (const m of seg.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}

function parseArgs(args, valueFlags) {
  const pos = [], flags = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--") { pos.push(...args.slice(i + 1)); break; }
    if (a.startsWith("-")) {
      const eq = a.indexOf("=");
      if (a.startsWith("--") && eq > 0) flags[a.slice(0, eq)] = a.slice(eq + 1);
      else if (valueFlags.has(a)) flags[a] = args[++i] ?? "";
      else flags[a] = true;
    } else pos.push(a);
  }
  return { pos, flags };
}

function splitSpec(raw) {
  const at = raw.indexOf("@", 1); // first "@" after a possible scope, so aliases like a@npm:b@1 keep their full spec
  return at > 0 ? { name: raw.slice(0, at), spec: raw.slice(at + 1) } : { name: raw, spec: "" };
}

function addPackages(plan, eco, positional, extra = {}) {
  for (const raw of positional) {
    const { name, spec } = splitSpec(raw);
    if (NON_REGISTRY.test(raw) || /^(?:npm:|git|https?:|file:|link:|github:|[./~])/i.test(spec)) {
      plan.blocks.push(`${raw}: installs from a URL, git repo, path or alias, which skips registry checks. Use a registry package and an exact version.`);
    } else plan.checks.push({ eco, name, spec, ...extra });
  }
}

function parseSegment(tokens, plan, now) {
  while (tokens.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[0])) tokens.shift(); // env prefixes
  if (!tokens.length) return;
  const bin = normBin(tokens[0]);
  const rest = tokens.slice(1);

  if (SHELLS.has(bin)) { // bash -c "npm i x"
    for (const t of rest) if (/\s/.test(t)) parseCommand(t, plan, now);
    return;
  }
  if (bin === "python" || bin === "python3" || bin === "py") {
    const m = rest.indexOf("-m");
    if (m >= 0 && rest[m + 1] === "pip") plan.blocks.push("Python packages are not used in this project (SECURITY.md). Do not install with pip.");
    return;
  }
  if (["pip", "pip3", "pipx", "conda", "poetry", "pdm"].includes(bin)) {
    if (rest.some((t) => /^(install|add|sync|update|upgrade)$/.test(t))) plan.blocks.push(`Python packages are not used in this project (SECURITY.md). Do not run \`${bin}\`; add a Python policy first if that changes.`);
    return;
  }
  if (bin === "uv") {
    if (rest.some((t) => /^(add|pip|tool|sync|run)$/.test(t))) plan.blocks.push("Python packages are not used in this project (SECURITY.md). Do not run `uv`.");
    return;
  }
  if (["yarn", "pnpm", "bun"].includes(bin)) {
    if (rest.some((t) => /^(add|install|i|dlx|up|update|upgrade|x)$/.test(t))) plan.blocks.push(`npm is this project's package manager (package-lock.json). Do not use ${bin}; it has a separate lockfile and settings.`);
    return;
  }

  if (bin === "npm" || bin === "npx") return parseNpm(bin, rest, plan, now);
  if (bin === "cargo") return parseCargo(rest, plan);
}

function parseNpm(bin, args, plan, now) {
  let sub, subArgs;
  if (bin === "npx") { sub = "exec"; subArgs = args; }
  else {
    const i = args.findIndex((a) => !a.startsWith("-"));
    if (i < 0) return;
    sub = args[i]; subArgs = args.slice(i + 1);
  }
  const { pos, flags } = parseArgs(subArgs, NPM_VALUE_FLAGS);

  if (flags["--registry"] && flags["--registry"] !== true && flags["--registry"].replace(/\/?$/, "/") !== NPM_REGISTRY) plan.blocks.push(`--registry ${flags["--registry"]}: only ${NPM_REGISTRY} is trusted.`);
  if (flags["--no-ignore-scripts"] || flags["--ignore-scripts"] === "false") plan.blocks.push("Re-enabling install scripts is not allowed; lifecycle scripts are how most npm malware runs (SECURITY.md).");

  if (/^(update|up|upgrade|udpate)$/.test(sub) || (sub === "audit" && pos[0] === "fix") || sub === "dedupe" || sub === "ddp") {
    plan.blocks.push(`npm ${sub} moves locked versions without review. Add or bump one package at a time with an exact version (SECURITY.md).`);
    return;
  }
  if (/^(install|i|add|in|ins|isntall|install-test|it)$/.test(sub)) {
    if (!pos.length) { plan.warns.push("`npm install` with no packages resolves ranges from package.json; prefer `npm ci` to install exactly what package-lock.json pins."); return; }
    addPackages(plan, "npm", pos, { before: flags["--before"] });
    if (!(Date.parse(flags["--before"]) <= now - COOLDOWN_DAYS * DAY)) plan.blocks.push(`Add --before=${isoDay(now - COOLDOWN_DAYS * DAY)} so npm resolves the package and all of its transitive dependencies as of ${COOLDOWN_DAYS}+ days ago.`);
    return;
  }
  if (sub === "exec" || sub === "x" || bin === "npx") {
    const pkgs = [flags["--package"], flags["-p"]].filter((v) => typeof v === "string");
    addPackages(plan, "npm", pkgs.length ? pkgs : pos.slice(0, 1), { before: flags["--before"] });
  }
}

function parseCargo(args, plan) {
  const i = args.findIndex((a) => !a.startsWith("-") && !a.startsWith("+"));
  if (i < 0) return;
  const sub = args[i];
  const { pos, flags } = parseArgs(args.slice(i + 1), CARGO_VALUE_FLAGS);

  if (sub === "update") {
    if (!flags["--precise"] && !flags["--dry-run"]) plan.blocks.push("`cargo update` moves every locked crate to its newest version without review. Use `cargo update -p <crate> --precise <version>` after vetting that version.");
    return;
  }
  if (sub !== "add" && sub !== "install") return;
  if (flags["--git"]) plan.blocks.push("--git installs unreviewed source from a git repo. Use a crates.io release.");
  if (flags["--registry"]) plan.blocks.push("--registry: only crates.io is trusted.");
  if (sub === "install" && pos.length && !flags["--locked"]) plan.blocks.push("`cargo install <crate>` must use --locked so the crate's own Cargo.lock pins its dependencies.");
  addPackages(plan, "cargo", pos);
}

function parseCommand(cmd, plan = { checks: [], blocks: [], warns: [] }, now = Date.now()) {
  for (const seg of cmd.split(/&&|\|\||[;|\n]/)) parseSegment(tokenize(seg.trim()), plan, now);
  return plan;
}

// ---------- registries ----------
async function getJson(url, init = {}) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(20000), headers: { accept: "application/json", "user-agent": "deskly-dep-guard", ...init.headers } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${url} answered HTTP ${res.status}`);
  return res.json();
}

async function npmInfo(name) {
  const j = await getJson(NPM_REGISTRY + name.replace("/", "%2F"));
  if (!j) return null;
  const time = j.time || {};
  const versions = Object.keys(j.versions || {})
    .map((num) => ({ num, at: Date.parse(time[num]), deprecated: !!j.versions[num].deprecated }))
    .filter((v) => !isNaN(v.at));
  let downloads = null;
  try { downloads = (await getJson(`https://api.npmjs.org/downloads/point/last-week/${name}`)).downloads; } catch { /* advisory only */ }
  return { versions, latest: (j["dist-tags"] || {}).latest, first: Date.parse(time.created), hasRepo: !!j.repository, downloads };
}

async function cratesInfo(name) {
  const j = await getJson(`https://crates.io/api/v1/crates/${name}`);
  if (!j) return null;
  return {
    versions: j.versions.map((v) => ({ num: v.num, at: Date.parse(v.created_at), yanked: v.yanked })),
    latest: j.crate.max_stable_version || j.crate.max_version,
    first: Date.parse(j.crate.created_at),
    hasRepo: !!j.crate.repository,
    downloads: j.crate.recent_downloads,
  };
}

const OSV_ECOSYSTEM = { npm: "npm", cargo: "crates.io" };

async function osvQuery(eco, name, version) {
  const j = await getJson("https://api.osv.dev/v1/query", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ version, package: { name, ecosystem: OSV_ECOSYSTEM[eco] } }) });
  return ((j && j.vulns) || []).filter((v) => !v.withdrawn).map((v) => ({ id: v.id, summary: v.summary || "" }));
}

async function osvBatch(entries) {
  const out = [];
  for (let i = 0; i < entries.length; i += 500) {
    const chunk = entries.slice(i, i + 500);
    const j = await getJson("https://api.osv.dev/v1/querybatch", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ queries: chunk.map((e) => ({ version: e.version, package: { name: e.name, ecosystem: OSV_ECOSYSTEM[e.eco] } })) }) });
    j.results.forEach((r) => out.push((r.vulns || []).map((v) => v.id)));
  }
  return out;
}

// ---------- vetting ----------
const newestStable = (versions) => versions.filter((v) => !v.num.includes("-") && !v.yanked).sort((a, b) => b.at - a.at)[0] || null;

// undefined = spec not supported, null = version not found
function pickVersion(eco, info, spec, cutoff) {
  if (eco === "cargo") {
    // Cargo resolves a bare version as a caret range, so only `=x.y.z` pins; anything else gets the newest release.
    if (spec.startsWith("=") && EXACT.test(spec.slice(1))) return info.versions.find((v) => v.num === spec.slice(1)) || null;
    return !spec || spec === "latest" || cutoff == null ? newestStable(info.versions) : newestStable(info.versions.filter((v) => v.at <= cutoff));
  }
  if (spec && EXACT.test(spec)) return info.versions.find((v) => v.num === spec) || null;
  if (spec && spec !== "latest") return undefined;
  if (cutoff != null) return newestStable(info.versions.filter((v) => v.at <= cutoff));
  return info.versions.find((v) => v.num === info.latest) || null;
}

async function vet({ eco, name, spec = "", before }, opts = {}, now = Date.now()) {
  const allow = loadAllowlist();
  const res = { name, eco, blocks: [], warns: [], version: null };
  const label = `${ecoLabel(eco)} ${name}${spec ? "@" + spec : ""}`;
  const block = (m) => res.blocks.push(`${label}: ${m}`);
  const warn = (m) => res.warns.push(`${label}: ${m}`);

  const twin = opts.typo === false ? null : lookalike(eco, name);
  if (twin && !allow[`${eco}:${name}`]) block(`name is one edit away from the popular package "${twin}". Typosquats and AI-invented names look like this. Confirm the name, or add "${eco}:${name}" to dep-allowlist.json.`);

  let info;
  try { info = await (eco === "npm" ? npmInfo : cratesInfo)(name); }
  catch (e) { block(`could not verify (${e.message}). Retry when online; blocked rather than guessed.`); return res; }
  if (!info) { block("not found on the official registry. Check the spelling; invented names are what attackers register."); return res; }

  const cutoff = before ? Date.parse(before) : null;
  const v = pickVersion(eco, info, spec, cutoff);
  if (v === undefined) { block("pin an exact version (for example name@1.2.3) or omit the version. Ranges and tags other than latest are not accepted."); return res; }
  if (v === null) { block(spec ? `version ${spec} does not exist.` : "no installable version found."); return res; }
  res.version = v.num;
  const key = keyOf(eco, name, v.num);
  const allowed = Object.prototype.hasOwnProperty.call(allow, key);
  const safeVersion = `${name}@${eco === "cargo" ? "=" : ""}`;

  if (v.yanked) block(`version ${v.num} is yanked (withdrawn by its author).`);
  if (!opts.skipAge && !allowed && now - v.at < COOLDOWN_DAYS * DAY) {
    const older = newestStable(info.versions.filter((x) => x.at <= now - COOLDOWN_DAYS * DAY));
    block(`version ${v.num} was published ${((now - v.at) / DAY).toFixed(1)} days ago (cooldown is ${COOLDOWN_DAYS}). ${older ? `Newest version past the cooldown: ${safeVersion}${older.num}.` : "No version is past the cooldown yet."} Or add "${key}" to dep-allowlist.json after review.`);
  }

  let vulns;
  try { vulns = await osvQuery(eco, name, v.num); }
  catch (e) { block(`could not check OSV advisories (${e.message}). Retry when online.`); vulns = []; }
  for (const x of vulns) {
    if (x.id.startsWith("MAL-")) block(`${v.num} is flagged as MALICIOUS (${x.id}) ${x.summary}. Never install it.`);
    else if (opts.advisoriesAreWarnings) warn(`${v.num} has advisory ${x.id} ${x.summary}`);
    else if (!allowed) block(`${v.num} has advisory ${x.id} ${x.summary}. Pick a patched version, or add "${key}" to dep-allowlist.json after review.`);
  }

  if (!allowed && !opts.skipMeta) {
    if (v.deprecated) warn(`${v.num} is deprecated by its maintainer.`);
    if (now - info.first < NEW_PACKAGE_DAYS * DAY) warn(`package is only ${Math.floor((now - info.first) / DAY)} days old.`);
    if (!info.hasRepo) warn("no repository link; the source cannot be compared with the published code.");
    if (typeof info.downloads === "number" && info.downloads < LOW_DOWNLOADS[eco]) warn(`only ${info.downloads} recent downloads; very little community vetting.`);
  }
  return res;
}

// ---------- lockfiles ----------
function parseNpmLock(text) {
  const out = [], problems = [];
  const lock = JSON.parse(text);
  for (const [p, e] of Object.entries(lock.packages || {})) {
    if (!p || e.link || !e.version) continue;
    const name = e.name || p.slice(p.lastIndexOf("node_modules/") + "node_modules/".length);
    if (e.resolved && !e.resolved.startsWith(NPM_REGISTRY)) problems.push(`npm ${name}@${e.version} resolves from ${e.resolved}, not ${NPM_REGISTRY}`);
    if (e.resolved && !e.integrity) problems.push(`npm ${name}@${e.version} has no integrity hash`);
    out.push({ eco: "npm", name, version: e.version });
  }
  return { entries: out, problems };
}

function parseCargoLock(text) {
  const out = [], problems = [];
  for (const block of text.split(/^\[\[package\]\]\s*$/m).slice(1)) {
    const name = (/^name = "(.+)"$/m.exec(block) || [])[1];
    const version = (/^version = "(.+)"$/m.exec(block) || [])[1];
    const source = (/^source = "(.+)"$/m.exec(block) || [])[1];
    if (!name || !version || !source) continue; // the workspace's own crates have no source
    if (!CARGO_SOURCES.includes(source)) problems.push(`cargo ${name} ${version} comes from ${source}, not crates.io`);
    else if (!/^checksum = /m.test(block)) problems.push(`cargo ${name} ${version} has no checksum`);
    out.push({ eco: "cargo", name, version });
  }
  return { entries: out, problems };
}

const LOCKFILES = [
  { file: "package-lock.json", parse: parseNpmLock },
  { file: "src-tauri/Cargo.lock", parse: parseCargoLock },
];

function git(args) {
  const r = spawnSync("git", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return r.status === 0 ? r.stdout : null;
}

function readLock(file, where) {
  if (where === "head") return git(["show", `HEAD:${file}`]);
  if (where === "index") return git(["show", `:${file}`]);
  try { return fs.readFileSync(path.join(ROOT, file), "utf8"); } catch { return null; }
}

async function pool(items, size, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await fn(items[i]); }
  }));
  return out;
}

async function checkLockfiles({ all, staged }) {
  const blocks = [], warns = [], notes = [];
  const allow = loadAllowlist();
  for (const { file, parse } of LOCKFILES) {
    const text = readLock(file, staged ? "index" : "work");
    if (text == null) continue;
    let cur;
    try { cur = parse(text); } catch (e) { blocks.push(`${file}: cannot be parsed (${e.message})`); continue; }
    blocks.push(...cur.problems.map((p) => `${file}: ${p}`));

    const baseText = all ? null : readLock(file, "head");
    let base = new Set();
    try { if (baseText) base = new Set(parse(baseText).entries.map((e) => keyOf(e.eco, e.name, e.version))); } catch { /* treat as all new */ }
    const targets = all ? cur.entries : cur.entries.filter((e) => !base.has(keyOf(e.eco, e.name, e.version)));
    if (!targets.length) continue;
    notes.push(`${file}: checking ${targets.length} ${all ? "locked" : "new or changed"} package(s)`);

    if (all) {
      let ids;
      try { ids = await osvBatch(targets); } catch (e) { blocks.push(`${file}: could not reach OSV (${e.message})`); continue; }
      targets.forEach((t, i) => {
        const bad = ids[i].filter((id) => id.startsWith("MAL-"));
        if (bad.length) blocks.push(`${t.eco} ${t.name}@${t.version} is flagged MALICIOUS (${bad.join(", ")})`);
        else if (ids[i].length) warns.push(`${t.eco} ${t.name}@${t.version} has advisories ${ids[i].join(", ")} (see npm audit / cargo audit)`);
      });
      continue;
    }
    const results = await pool(targets, 6, (t) => vet({ eco: t.eco, name: t.name, spec: t.eco === "cargo" ? `=${t.version}` : t.version }, { typo: false, skipMeta: Object.prototype.hasOwnProperty.call(allow, keyOf(t.eco, t.name, t.version)) }));
    for (const r of results) { blocks.push(...r.blocks); warns.push(...r.warns); }
  }
  return { blocks, warns, notes };
}

// ---------- main ----------
function report(title, { blocks, warns, notes = [] }) {
  const out = [title];
  for (const n of notes) out.push(`  ${n}`);
  for (const b of blocks) out.push(`  [BLOCK] ${b}`);
  for (const w of warns) out.push(`  [warn]  ${w}`);
  if (!blocks.length && !warns.length) out.push("  No issues found.");
  return out.join("\n");
}

async function main() {
  const argv = process.argv.slice(2);

  if (argv.includes("--lockfiles")) {
    const r = await checkLockfiles({ all: argv.includes("--all"), staged: argv.includes("--staged") });
    (r.blocks.length ? process.stderr : process.stdout).write(report("Dependency check (lockfiles)", r) + "\n");
    if (r.blocks.length) process.stderr.write("Blocked: see SECURITY.md. Review each package, then use .claude/hooks/dep-allowlist.json (or --no-verify once, if you have reviewed it).\n");
    process.exit(r.blocks.length ? 1 : 0);
  }

  if (argv.includes("--claude")) {
    let input = {};
    try { input = JSON.parse(fs.readFileSync(0, "utf8")); } catch { process.exit(0); }
    if (input.hook_event_name !== "PreToolUse") process.exit(0);
    const cmd = (input.tool_input && input.tool_input.command) || "";
    const plan = parseCommand(cmd);
    if (!plan.checks.length && !plan.blocks.length && !plan.warns.length) process.exit(0);

    const results = await Promise.all(plan.checks.map((c) => vet(c)));
    const blocks = [...plan.blocks, ...results.flatMap((r) => r.blocks)];
    const warns = [...plan.warns, ...results.flatMap((r) => r.warns)];
    const text = report("Dependency guard", { blocks, warns });
    if (blocks.length) {
      process.stderr.write(text + "\nNot installed. Follow SECURITY.md; do not work around this check. If a block looks wrong, tell the user and let them decide.\n");
      process.exit(2);
    }
    if (warns.length) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", additionalContext: text + "\nReview these warnings with the user before relying on the package." } }));
    process.exit(0);
  }

  process.stderr.write("Usage: dep-guard.js --claude | --lockfiles [--staged] [--all]\n");
  process.exit(1);
}

module.exports = { parseCommand, lookalike, levenshtein, pickVersion, parseNpmLock, parseCargoLock, newestStable, COOLDOWN_DAYS };

if (require.main === module) main().catch((e) => { process.stderr.write(`dep-guard failed: ${e.message}\n`); process.exit(2); });
