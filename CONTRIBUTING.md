# Contributing

Guide for contributors and maintainers. End-user install and usage live in [README.md](README.md).

## Prerequisites

- **Node.js** >= 22.18 (the tests run the TypeScript sources directly)
- **npm** (ships with Node)
- **python3** for the real-pty end-to-end test

## Getting started

```bash
git clone https://github.com/ysskrishna/osc7577-js.git
cd osc7577-js
npm ci
```

Run the full checkpoint before opening a PR or cutting a release:

```bash
npm ci && npm run typecheck && npm test && npm run build && npm run e2e
```

## Commands

| Command | Purpose |
|---------|---------|
| `npm ci` | Install from lockfile (CI and clean installs) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Unit tests and spec vectors |
| `npm run build` | Compile `src/` -> `dist/` |
| `npm run e2e` | Real-pty end-to-end test against `dist/` |
| `OSC7577_PY=../osc7577 python3 test/cross_python.py` | Byte-for-byte comparison with a checkout of the Python package |
| `make release` | Tag `v$(version)` from `package.json` and push (triggers CI publish) |
| `bash scripts/validate-release.sh` | Check `package.json`, `package-lock.json` and `CHANGELOG.md` agree on the version |

## Conventions

- The spec is the source of truth. A change that alters the bytes on the wire needs a spec reference and a test vector.
- The token must never appear in output, logs or errors.
- Use `.ts` extensions in `src/` imports (`rewriteRelativeImportExtensions` turns them into `.js`).
- No runtime dependencies.

AI agents working in this repo should also read [AGENTS.md](AGENTS.md).

## CI

| Workflow | Trigger | Purpose |
|----------|---------|---------|
| `ci.yml` | PR and push to `main` | typecheck, test, build, pty e2e on Ubuntu and macOS, Node 22 and 24 |
| `create-release.yml` | push tag `v*.*.*` | GitHub Release from the matching nonempty `CHANGELOG.md` section using `ysskrishna/changelog-release-action@v1` |
| `publish-npm.yml` | push tag `v*`, release published, manual dispatch | validate, test, `npm publish` via OIDC |

Publish uses the GitHub **`prod`** environment and [npm trusted publishing](https://docs.npmjs.com/trusted-publishers), so there is no `NPM_TOKEN` secret in CI.

## Releasing

Package: [`osc7577`](https://www.npmjs.com/package/osc7577)

1. Bump `version` in `package.json`, run `npm install --package-lock-only`, and add a `## [x.y.z]` section to `CHANGELOG.md` (required by **Create Release**).
2. Run `bash scripts/validate-release.sh` and the full checkpoint locally.
3. Merge to `main`.
4. Tag and push:

```bash
make release
```

## Troubleshooting

| Problem | Fix |
|---------|-----|
| `npm test` fails with a syntax error | Use Node 22.18 or later, which runs `.ts` files directly |
| `npm run e2e` says `out of pty devices` | Run it outside a sandbox; it needs a real pty |
| `Create Release` failed | Add a matching `## [x.y.z]` block in `CHANGELOG.md` |
| CI publish `403` | Trusted publisher must match repo, `publish-npm.yml`, and `prod` |
| Tag != `package.json` | Version on the tagged commit must match the tag (`v0.1.1` -> `"0.1.1"`) |
| `npm publish` version exists | Bump the version before tagging; npm cannot republish a version |
