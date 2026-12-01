#!/usr/bin/env node
/* Security scan: leaked secrets, risky code patterns and vulnerable dependencies.

   Runs at two points:
   1. Before raising a PR
        - git pre-push (.githooks/pre-push)            -> --pr
        - Claude Code PreToolUse on `gh pr create`      -> --claude
   2. After pulling changes
        - git post-merge / post-rewrite (.githooks)     -> --pull
        - Claude Code PostToolUse on `git pull`         -> --claude

   Manual use:
     node .claude/hooks/security-scan.js --all      scan every tracked file
     node .claude/hooks/security-scan.js --pr       scan what this branch adds over main
     node .claude/hooks/security-scan.js --pull     scan what the last pull brought in
   Flags: --strict (medium findings also block), --audit (always run dependency audits)

   Only lines ADDED by the change are scanned in --pr/--pull, so old code does not nag.
   Suppress a deliberate false positive by putting `security-scan:ignore` on that line.

   Blocking: high severity blocks a PR (exit 1 for git, exit 2 for Claude). After a pull the
   scan only reports, since the pulled code is already in the tree. */
"use strict";
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..", "..");
const BASE_BRANCH = "main";
const IGNORE_MARK = "security-scan:ignore";
const SKIP_FILE = /(^|\/)(node_modules|target|\.git)\/|(^|\/)(package-lock\.json|Cargo\.lock)$|\.(png|jpe?g|gif|ico|icns|woff2?|ttf|exe|dll|zip|webp|svg)$/i;
const SELF = ".claude/hooks/security-scan.js";
const DEP_FILES = /^(package(-lock)?\.json|src-tauri\/(Cargo\.(toml|lock)))$/;

// ---------- rules ----------
const PLACEHOLDER = /(example|your[_-]?|xxxx|changeme|placeholder|dummy|sample|<[^>]+>|\$\{|process\.env|todo)/i;

const SECRET_RULES = [
  { id: "private-key", re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY(?: BLOCK)?-----/, msg: "Private key" },
  { id: "aws-key", re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/, msg: "AWS access key id" },
  { id: "github-token", re: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,})\b/, msg: "GitHub token" },
  { id: "slack-token", re: /\bxox[abprs]-[A-Za-z0-9-]{10,}/, msg: "Slack token" },
  { id: "google-api-key", re: /\bAIza[0-9A-Za-z_-]{35}\b/, msg: "Google API key" },
  { id: "anthropic-key", re: /\bsk-ant-[A-Za-z0-9_-]{20,}/, msg: "Anthropic API key" },
  { id: "openai-key", re: /\bsk-(?:proj-)?[A-Za-z0-9]{32,}\b/, msg: "OpenAI-style secret key" },
  { id: "stripe-key", re: /\b[sr]k_live_[A-Za-z0-9]{16,}/, msg: "Stripe live key" },
  { id: "tauri-signing", re: /TAURI_(?:SIGNING_)?PRIVATE_KEY(?:_PASSWORD)?\s*[:=]\s*["']?[^\s"']{8,}/, msg: "Tauri signing key" },
  { id: "url-credentials", re: /\b[a-z][a-z0-9+.-]*:\/\/[^\s:@/"']+:[^\s@/"']{3,}@[^\s/"']+/i, msg: "Credentials embedded in a URL" },
  { id: "jwt", re: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/, msg: "JSON Web Token" },
  { id: "generic-secret", re: /\b(?:api[_-]?key|secret|token|passwd|password|auth[_-]?key|private[_-]?key)\b["']?\s*[:=]\s*["'][^"'\s]{12,}["']/i, msg: "Hard-coded credential assignment", soft: true },
];

const CODE_RULES = [
  { id: "eval", sev: "high", ext: /\.(js|html)$/, re: /\beval\s*\(|\bnew Function\s*\(/, msg: "eval / new Function runs arbitrary code" },
  { id: "string-timer", sev: "high", ext: /\.(js|html)$/, re: /\bset(?:Timeout|Interval)\s*\(\s*["'`]/, msg: "String passed to a timer is evaluated as code" },
  { id: "document-write", sev: "medium", ext: /\.(js|html)$/, re: /\bdocument\.write(?:ln)?\s*\(/, msg: "document.write can inject markup" },
  { id: "innerhtml", sev: "medium", ext: /\.(js|html)$/, re: /\.(?:innerHTML|outerHTML)\s*(?:\+)?=\s*(?!\s*(?:""|''|``|["'`][^"'`$+]*["'`]\s*;?\s*(?:\/\/.*)?$))|\binsertAdjacentHTML\s*\(/, msg: "Dynamic HTML (XSS risk if it holds user, note or network data); prefer textContent" },
  { id: "plain-http", sev: "medium", ext: /\.(js|html|json|rs)$/, re: /["'`]http:\/\/(?!localhost|127\.0\.0\.1|\[::1\]|www\.w3\.org)/, msg: "Plain-HTTP URL; use https" },
  { id: "blank-no-rel", sev: "low", ext: /\.html$/, re: /target\s*=\s*["']_blank["'](?![^>]*\brel\s*=)/, msg: "target=_blank without rel=noopener" },
  { id: "rust-unsafe", sev: "medium", ext: /\.rs$/, re: /\bunsafe\s*(?:\{|fn\b|impl\b)/, msg: "unsafe Rust block; needs a justification" },
  { id: "rust-command", sev: "medium", ext: /\.rs$/, re: /\bCommand::new\s*\(/, msg: "Spawns a process; make sure arguments are never user-controlled" },
  { id: "tauri-dangerous", sev: "high", ext: /\.(json|toml)$/, re: /dangerousRemoteDomainIpcAccess|dangerousDisableAssetCspModification|"dangerous[A-Za-z]*"\s*:\s*true/, msg: "Tauri 'dangerous' option weakens the sandbox" },
  { id: "tauri-wildcard", sev: "medium", ext: /(^|\/)capabilities\/.*\.json$|tauri\.conf\.json$/, re: /"(?:fs|shell|http|opener):[a-z-]*\*"|"scope"\s*:\s*\[\s*"\*\*?"/, msg: "Wildcard Tauri permission or scope" },
];

const SENSITIVE_NAMES = /(^|\/)(\.env(\..*)?|id_rsa|id_ed25519|.*\.(pem|pfx|p12|key|keystore|jks)|widgets_state(\.corrupt)?\.json|credentials\.json|secrets?\.(json|ya?ml|toml))$/i;

// ---------- git helpers ----------
function git(args) {
  const r = spawnSync("git", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return r.status === 0 ? r.stdout : null;
}
const rel = (f) => f.split(path.sep).join("/");

function baseRef() {
  for (const ref of [`origin/${BASE_BRANCH}`, BASE_BRANCH]) {
    const mb = git(["merge-base", "HEAD", ref]);
    if (mb) return mb.trim();
  }
  return null;
}

// Added lines of a unified diff -> [{ file, line, text }]
function parseDiff(diff) {
  const out = [];
  let file = null, n = 0;
  for (const raw of diff.split("\n")) {
    let m;
    if ((m = /^\+\+\+ b\/(.+)$/.exec(raw))) { file = m[1]; continue; }
    if (raw.startsWith("+++ ")) { file = null; continue; }
    if ((m = /^@@ -\d+(?:,\d+)? \+(\d+)/.exec(raw))) { n = Number(m[1]); continue; }
    if (file && raw.startsWith("+") && !raw.startsWith("+++")) out.push({ file, line: n++, text: raw.slice(1) });
  }
  return out;
}

function collect(mode) {
  let lines = [], files = [], added = [], label;
  if (mode === "all") {
    label = "all tracked files";
    files = (git(["ls-files"]) || "").split("\n").filter(Boolean);
    added = files;
    for (const f of files) {
      if (SKIP_FILE.test(f)) continue;
      let text;
      try { text = fs.readFileSync(path.join(ROOT, f), "utf8"); } catch { continue; }
      text.split(/\r?\n/).forEach((t, i) => lines.push({ file: f, line: i + 1, text: t }));
    }
    return { lines, files, added, label };
  }
  let range;
  if (mode === "pull") {
    const prev = git(["rev-parse", "--verify", "-q", "ORIG_HEAD"]) ? "ORIG_HEAD" : "HEAD~1";
    range = [prev, "HEAD"];
    label = `changes brought in by the last pull (${prev}..HEAD)`;
  } else {
    const base = baseRef();
    if (!base) { label = `no ${BASE_BRANCH} branch found; scanning uncommitted changes only`; range = ["HEAD"]; }
    else { range = [base]; label = `this branch vs ${BASE_BRANCH} (including uncommitted changes)`; }
  }
  const diff = git(["diff", "-U0", "--no-color", ...range]) || "";
  lines = parseDiff(diff);
  files = (git(["diff", "--name-only", "--diff-filter=ACMR", ...range]) || "").split("\n").filter(Boolean);
  added = (git(["diff", "--name-only", "--diff-filter=A", ...range]) || "").split("\n").filter(Boolean);
  return { lines, files, added, label };
}

// ---------- scanning ----------
function scan({ lines, files, added }) {
  const findings = [];
  const add = (sev, f, line, id, msg, snippet) => findings.push({ sev, file: f, line, id, msg, snippet });

  for (const f of added) {
    if (SENSITIVE_NAMES.test(f)) add("high", f, 0, "sensitive-file", "Sensitive file is being committed; remove it and add it to .gitignore", "");
  }

  for (const { file, line, text } of lines) {
    if (file === SELF || SKIP_FILE.test(file) || text.includes(IGNORE_MARK)) continue;
    if (text.length > 2000) continue; // minified blobs
    const snippet = text.trim().slice(0, 100);

    for (const r of SECRET_RULES) {
      if (!r.re.test(text)) continue;
      if (PLACEHOLDER.test(text)) continue;
      add(r.soft ? "medium" : "high", file, line, r.id, `${r.msg}: rotate it if real, and keep it out of git`, redact(snippet));
    }
    for (const r of CODE_RULES) {
      if (r.ext.test(file) && r.re.test(text)) add(r.sev, file, line, r.id, r.msg, snippet);
    }
  }
  return findings;
}

function redact(s) {
  return s.replace(/(["'=:]\s*)([A-Za-z0-9_\-./+=]{8,})/g, (_, p, v) => p + v.slice(0, 4) + "…[redacted]");
}

// ---------- dependency audits ----------
function sh(cmd, args, timeout) {
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: "utf8", timeout, shell: process.platform === "win32", maxBuffer: 64 * 1024 * 1024 });
  return r;
}

function audits() {
  const findings = [], notes = [];
  if (fs.existsSync(path.join(ROOT, "package-lock.json"))) {
    const r = sh("npm", ["audit", "--json"], 90000);
    try {
      const v = JSON.parse(r.stdout).metadata.vulnerabilities;
      const hi = (v.high || 0) + (v.critical || 0);
      if (hi) findings.push({ sev: "high", file: "package-lock.json", line: 0, id: "npm-audit", msg: `npm audit: ${v.critical || 0} critical, ${v.high || 0} high vulnerabilities (run: npm audit)`, snippet: "" });
      if (v.moderate) findings.push({ sev: "medium", file: "package-lock.json", line: 0, id: "npm-audit", msg: `npm audit: ${v.moderate} moderate vulnerabilities (run: npm audit)`, snippet: "" });
    } catch { notes.push("npm audit could not run (offline?); skipped"); }
  }
  if (fs.existsSync(path.join(ROOT, "src-tauri", "Cargo.lock"))) {
    const has = sh("cargo", ["audit", "--version"], 15000);
    if (has.status !== 0) notes.push("cargo-audit not installed; Rust dependencies unchecked (cargo install cargo-audit)");
    else {
      const r = sh("cargo", ["audit", "--json", "-f", "src-tauri/Cargo.lock"], 90000);
      try {
        const list = JSON.parse(r.stdout).vulnerabilities.list;
        for (const x of list) findings.push({ sev: "high", file: "src-tauri/Cargo.lock", line: 0, id: "cargo-audit", msg: `${x.advisory.id}: ${x.package.name} ${x.package.version} - ${x.advisory.title}`, snippet: "" });
      } catch { notes.push("cargo audit could not run (offline?); skipped"); }
    }
  }
  return { findings, notes };
}

// ---------- main ----------
function main() {
  const argv = process.argv.slice(2);
  let mode = argv.includes("--all") ? "all" : argv.includes("--pull") ? "pull" : "pr";
  let claude = false, event = "";

  if (argv.includes("--claude")) {
    claude = true;
    let input = {};
    try { input = JSON.parse(fs.readFileSync(0, "utf8")); } catch { /* no stdin */ }
    const cmd = (input.tool_input && input.tool_input.command) || "";
    event = input.hook_event_name || "";
    if (event === "PreToolUse" && /\bgh\s+pr\s+create\b/.test(cmd)) mode = "pr";
    else if (event === "PostToolUse" && /\bgit\s+(?:-\S+\s+)*pull\b/.test(cmd)) mode = "pull";
    else process.exit(0);
  }

  const data = collect(mode);
  let findings = scan(data);
  const notes = [];
  const depsChanged = data.files.some((f) => DEP_FILES.test(f));
  if (mode === "all" || argv.includes("--audit") || depsChanged) {
    const a = audits();
    findings = findings.concat(a.findings);
    notes.push(...a.notes);
  }

  const order = { high: 0, medium: 1, low: 2 };
  findings.sort((a, b) => order[a.sev] - order[b.sev] || a.file.localeCompare(b.file) || a.line - b.line);
  const count = (s) => findings.filter((f) => f.sev === s).length;
  const strict = argv.includes("--strict");
  const blocking = findings.filter((f) => f.sev === "high" || (strict && f.sev === "medium"));

  const out = [];
  out.push(`Security scan (${mode}): ${data.label}`);
  if (!findings.length) out.push("No issues found.");
  for (const f of findings) {
    out.push(`  [${f.sev.toUpperCase()}] ${f.file}${f.line ? ":" + f.line : ""}  ${f.id}: ${f.msg}${f.snippet ? "\n          > " + f.snippet : ""}`);
  }
  for (const n of notes) out.push(`  note: ${n}`);
  if (findings.length) out.push(`${count("high")} high, ${count("medium")} medium, ${count("low")} low. Mark a reviewed false positive with "${IGNORE_MARK}" on that line.`);

  const report = out.join("\n");
  const shouldBlock = mode === "pr" && blocking.length > 0;

  if (claude) {
    if (!findings.length && !notes.length) process.exit(0);
    if (shouldBlock) {
      process.stderr.write(report + "\nFix the high-severity findings before raising the PR.\n");
      process.exit(2);
    }
    // Non-blocking: surface the report to Claude as context.
    process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: event, additionalContext: report } }));
    process.exit(0);
  }

  (shouldBlock ? process.stderr : process.stdout).write(report + "\n");
  if (shouldBlock) process.stderr.write("Blocked: fix the high-severity findings (or bypass once with --no-verify if you have reviewed them).\n");
  process.exit(shouldBlock ? 1 : 0);
}

main();
