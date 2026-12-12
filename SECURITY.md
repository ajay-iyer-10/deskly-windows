# Security: dependency policy

Deskly pulls code from npm (the Tauri CLI and API) and crates.io (the Rust backend). A compromised package runs with the same access as the developer or the app. Attackers usually hijack a maintainer account and publish a poisoned *new version* of a trusted package, so this policy checks versions, not just names.

Scope: npm and Cargo. Python is not used in this project; `pip`, `uv` and similar are blocked until a Python policy is added here.

## Rules

1. **Official registries only.** npm packages come from `registry.npmjs.org`, crates from crates.io. No git, URL, tarball, path or alias installs, and no `--registry` overrides (enforced in `.npmrc` and `dep-guard.js`).
2. **7-day cooldown.** Do not install a version published less than 7 days ago. Poisoned releases are normally detected and pulled within days. This covers transitive dependencies too: npm installs must pass `--before=<date at least 7 days ago>`.
3. **No install scripts.** `ignore-scripts=true` in `.npmrc`. Lifecycle scripts are how most npm malware executes. If a package truly needs one, run it by hand after review; never turn the setting off.
4. **Exact versions.** `save-exact=true`, and installs name an exact version (`name@1.2.3`) or take `latest`. Ranges and other tags are rejected. In Cargo, pin with `=`.
5. **Lockfiles are code.** `package-lock.json` and `src-tauri/Cargo.lock` are committed. Install from them with `npm ci` and `cargo build --locked`. Review every lockfile diff: unexpected packages, changed sources, missing integrity hashes or checksums.
6. **No blind updates.** `npm update`, `npm audit fix`, bare `cargo update` and `cargo install <crate>` without `--locked` are blocked. Bump one package at a time, after vetting the target version.
7. **Vet before adding.** See the checklist below.

## Vetting a new dependency

`dep-guard.js` does the machine-checkable part automatically (see the next section). You still need to judge:

- Do we need it? A few lines of our own code are safer than a new dependency, and this project deliberately has almost none.
- Is the name exactly right? Typosquats (`lodsh`, `serde_jsom`) and names an AI assistant invented are the cheapest attacks.
- Does it look maintained: a repository link that matches, recent releases by the same people, real usage?
- How big is its dependency tree? Check `npm ls` / `cargo tree` after adding.
- Does it need `unsafe`, build scripts (`build.rs`) or network access it should not need?

## What is enforced, and where

| Layer | What it does | Where |
|---|---|---|
| `.npmrc` | official registry, no install scripts, exact versions | repo root |
| Claude `PreToolUse` hook | before `npm install/exec`, `npx`, `cargo add/install/update`: checks the package exists, is not a lookalike, is past the cooldown, is not yanked, has no OSV advisory; blocks `pip`/`uv`/`yarn`/`pnpm` | `.claude/hooks/dep-guard.js --claude` |
| git `pre-commit` | when a lockfile is staged, checks each new or changed locked package (including transitive ones) with the same rules, plus registry sources and integrity hashes | `.githooks/pre-commit` |
| Manual scans | `npm run deps:check` (every locked package against OSV, malware = fail), `npm run deps:signatures` (npm provenance), `npm run security` (code scan plus `npm audit` / `cargo audit`) | `package.json` |

Findings come from [OSV.dev](https://osv.dev), which aggregates the GitHub Advisory Database, RustSec and the OpenSSF malicious-packages feed (`MAL-*` IDs). A `MAL-*` advisory always blocks and cannot be allowed.

Enable the git hooks once per clone: `npm run hooks:install`. Optional but recommended: `cargo install cargo-audit --locked` so `npm run security` also covers Rust advisories.

### Limits

These checks reduce risk; they do not remove it.
- A brand-new malicious release is only caught by the cooldown, not by advisories, because none exist yet.
- Hooks see commands, not intent. Editing `package.json` or `Cargo.toml` by hand skips the install hook; the pre-commit lockfile check still catches it before it is committed.
- A registry or OSV outage blocks installs (fail closed) rather than letting them through.
- `--no-verify` and running commands outside Claude bypass the hooks. Use them only after a manual review.

## Adding a package (npm)

```
# date 7 days ago:  PowerShell  (Get-Date).AddDays(-7).ToString('yyyy-MM-dd')
#                   bash        date -u -d '7 days ago' +%F
npm install some-package@1.2.3 --before=2026-11-24
```
Then review the `package-lock.json` diff, run `npm test`, and commit. For a dev tool, add `--save-dev`.

## Adding a crate (Cargo)

```
cargo add some-crate@=1.2.3
cargo build --locked   # after reviewing the Cargo.lock diff
```
`cargo add` takes the newest release if you omit the version, and the guard blocks it if that release is under 7 days old; the message names the newest release past the cooldown.

## Exceptions

If a block is a false positive or a fix is urgent (for example a security patch published yesterday), review the release yourself (changelog, diff against the previous version, maintainer), then add an entry to `.claude/hooks/dep-allowlist.json`:

```json
{ "npm:some-package@1.2.3": "Reviewed 2026-12-01 by <name>: urgent patch for CVE-..., diffed against 1.2.2" }
```
Allowlist changes are reviewed like code in the PR. Use `npm:name` / `cargo:name` (no version) only to accept a lookalike name.

## Rules for the AI agent

These apply to Claude Code and any other agent working in this repo.

1. **Never delete outside the workspace.** The agent may delete files and folders only inside this repository folder. Anything outside it (other projects, the home directory, Downloads, system or user config, the Windows registry) is off limits for `rm`, `del`, `Remove-Item`, `rmdir`, `git clean` and any other command or script that removes or overwrites data, including through symlinks, junctions, `..` paths or environment variables that resolve outside. Before deleting, resolve the full path and confirm it is inside the repo. If something outside the workspace needs removing, tell the user and let them do it.
2. **Ask before installing anything from the internet**, except npm packages and Rust crates, which follow the dependency rules above. That covers downloaded installers, binaries and scripts, `curl | sh` and `iwr | iex` style one-liners, `winget` / `choco` / `scoop` installs, `cargo install` of tools, VS Code extensions, git clones of other repositories, and any file fetched to be run. The agent must name what it wants to install, where it comes from and why, then wait for an explicit yes. Approval for one install does not cover another.
3. **Downloaded files are untrusted.** Put them in their own empty folder, never run them from the repo root, and do not execute anything fetched from the internet until the user has approved it.
4. **Python is not used here**, so `pip`, `uv` and similar stay blocked (see the scope note at the top).

## If a dependency is reported compromised

1. Find out whether we have it: `npm ls <name>` and `cargo tree -i <name>`, and look at `package-lock.json` / `Cargo.lock` history for the affected version range.
2. If an affected version was ever installed on a machine, treat that machine's secrets (tokens, SSH keys, signing keys such as `TAURI_SIGNING_PRIVATE_KEY`) as exposed and rotate them.
3. Remove or pin to a safe version, delete `node_modules`, reinstall with `npm ci`, and rebuild with `cargo build --locked`.
4. If a released build contained it, publish a fixed release and say so in the release notes.
5. Run `npm run deps:check` and `npm run security` to confirm the tree is clean.

## Reporting a vulnerability in Deskly

Open a private security advisory on the GitHub repository, or email the maintainer. Please do not file public issues for undisclosed vulnerabilities.
