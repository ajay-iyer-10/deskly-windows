#!/usr/bin/env node
/* Runs only the tests affected by the changed files.

   Used two ways:
   - Claude Code PostToolUse hook: the edited file arrives as JSON on stdin.
     Exit 2 + stderr sends the failure back to Claude so it fixes it right away.
   - git pre-commit (.githooks/pre-commit): staged files are passed as arguments.

   Mapping:
     dist/shared/<id>-shared.js, dist/widgets/<id>.html -> tests/<id>.test.js + contract
     common.js, widget-registry.js, widget.css, index.html, tests/helpers.js -> every Node test
     tests/<name>.test.js -> that file
     src-tauri/**.rs, Cargo.toml -> cargo test (+ contract when main.rs changes, for WIDGETS) */
"use strict";
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..", "..");
const TESTS = path.join(ROOT, "tests");

function rel(file) {
  const abs = path.isAbsolute(file) ? file : path.join(ROOT, file);
  return path.relative(ROOT, abs).split(path.sep).join("/");
}

function plan(files) {
  const node = new Set();
  let all = false, rust = false;
  const add = (name) => { if (fs.existsSync(path.join(TESTS, name))) node.add(name); };
  for (const f of files.map(rel)) {
    let m;
    if ((m = /^dist\/shared\/([\w-]+)-shared\.js$/.exec(f)) || (m = /^dist\/widgets\/([\w-]+)\.html$/.exec(f))) {
      add(m[1] + ".test.js");
      add("contract.test.js");
    } else if (/^dist\/(shared\/(common\.js|widget-registry\.js|widget\.css)|index\.html)$/.test(f) || f === "tests/helpers.js") {
      all = true;
    } else if ((m = /^tests\/([\w-]+\.test\.js)$/.exec(f))) {
      add(m[1]);
    } else if (/^src-tauri\/(src\/.*\.rs|Cargo\.toml)$/.test(f)) {
      rust = true;
      if (f === "src-tauri/src/main.rs") add("contract.test.js");
    }
  }
  return { node: all ? ["*.test.js"] : [...node], rust };
}

function run(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  if (r.error) return { ok: false, out: `${cmd} failed to start: ${r.error.message}` };
  return { ok: r.status === 0, out: (r.stdout || "") + (r.stderr || "") };
}

// Keep the failure report short enough to be useful.
function failures(out) {
  const lines = out.split(/\r?\n/);
  const keep = lines.filter(l => /^not ok|^\s+(error|expected|actual|location|failureType):|^\s+[+-] |AssertionError|panicked|^test .* FAILED|^error(\[|:)|^---- /.test(l));
  return (keep.length ? keep : lines.slice(-40)).slice(0, 80).join("\n");
}

function main(files) {
  const p = plan(files);
  const problems = [];
  if (p.node.length) {
    const r = run(process.execPath, ["--test", ...p.node.map(t => "tests/" + t)], ROOT);
    if (!r.ok) problems.push(`Node tests failed (${p.node.join(", ")}):\n${failures(r.out)}`);
  }
  if (p.rust) {
    const r = run("cargo", ["test", "--quiet"], path.join(ROOT, "src-tauri"));
    if (!r.ok) problems.push(`cargo test failed:\n${failures(r.out)}`);
  }
  if (problems.length) {
    process.stderr.write(problems.join("\n\n") + "\n");
    process.exit(2);
  }
}

if (process.argv.length > 2) {
  main(process.argv.slice(2));
} else {
  let input = "";
  process.stdin.on("data", d => (input += d));
  process.stdin.on("end", () => {
    let file = "";
    try { const j = JSON.parse(input); file = (j.tool_input && (j.tool_input.file_path || j.tool_input.notebook_path)) || ""; } catch (e) {}
    if (file) main([file]);
  });
}
