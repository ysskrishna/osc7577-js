# AGENTS.md

Operating manual for AI agents working in this repository.

## Stack

- **Runtime:** Node.js >= 22, ESM (`"type": "module"`)
- **Language:** TypeScript (`tsc` -> `dist/`), zero runtime dependencies
- **Spec:** [Program Resume Protocol, revision 0.6](https://www.superlogical.com/rex/docs/build/program-resume)
- **Tests:** `node:test`, running the `.ts` sources directly (Node 22.18 or later), plus a Python real-pty end-to-end test
- **CI:** GitHub Actions on `pull_request` and `push` to `main`, Ubuntu and macOS, Node 22 and 24

## Commands

| Command | Purpose |
|---------|---------|
| `npm ci` | Install from lockfile (CI and clean installs) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Unit tests and spec vectors (`node --test test/*.test.ts`) |
| `npm run build` | Compile `src/` -> `dist/` |
| `npm run e2e` | Real-pty end-to-end test against `dist/` (needs `python3`; run after `build`) |
| `OSC7577_PY=../osc7577 python3 test/cross_python.py` | Optional: compare 500 random reports byte for byte with the Python package |

Full checkpoint before merge:

```bash
npm ci && npm run typecheck && npm test && npm run build && npm run e2e
```

## Always

- Run `npm test` (and the full checkpoint when changing behavior) before committing.
- Keep the output byte-identical to the spec's published examples and to the Python [osc7577](https://pypi.org/project/osc7577/) package.
- Never write the token to any output, log or error message.
- Send a clear before throwing when a command cannot be reported, so an older command is never resumed in its place.
- Use `.ts` extensions in `src/` imports (rewritten to `.js` on build).
- Match existing code style and keep diffs minimal.

## Ask first

- Adding a runtime dependency.
- Following a new spec revision that changes the wire format.
- Publishing to npm or changing the package name.

## Never

- Commit secrets, tokens, or `.env` files.
- Write to stdout from library code; `report()` and `clear()` write only to the terminal stream they are given.

See [CONTRIBUTING.md](CONTRIBUTING.md) for local setup, CI, and release workflow.

## Releases

When the owner asks to ship a release:

1. Bump `version` in `package.json` and run `npm install --package-lock-only`. Run `bash scripts/validate-release.sh`.
2. Add a `## [x.y.z]` section to `CHANGELOG.md` with a footer compare link.
3. Run the full checkpoint locally.
4. Merge to `main`.
5. Tag and push: `make release` (creates `v$(package.json version)` and triggers GitHub Release + npm publish).

Do not create tags or GitHub releases unless the owner asks.
