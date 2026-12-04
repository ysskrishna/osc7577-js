# VERIFY: osc7577 (npm) 0.1.0

Re-tested on my computer on 5 Dec 2026, about 05:00 IST (Node v24.22.1, TypeScript 5.9). Ready to push as github.com/ysskrishna/osc7577-js.

## Changed since the 4 Dec draft
- The spec moved to **revision 0.6** (2026-12-01). I added the Windows path rules in `src/paths.ts`, exported `isAbsolute` and `isBareCommand`, and added a `windows` option to `encode`, `buildBody` and `verify`. The default is the running platform.
- I added the spec's lazygit `cwd` vector, and a `test/windows.test.ts`.
- `.gitignore` used to say `workspace/node_modules/`, so `node_modules` would have been committed. It is fixed. CI and publish now use `npm ci`.

## Tested on my computer (all pass)
| Check | Result |
|---|---|
| `npm run typecheck` (strict) | no errors |
| `npm test` | 49/49 pass (42 before, plus 7 new) |
| Spec rev 0.6 examples (nvim, clear, lazygit cwd, resume-wrap) | identical bytes and macs |
| Spec invalid-report table (10 rows) | each one Ignored or Rejected, as the spec says |
| `npm run build`, then `python3 test/pty_e2e.py` (a real pty: report, verify, clear, an unreportable command sends clear, check without a token) | pass |
| `OSC7577_PY=../osc7577 python3 test/cross_python.py` (500 random cases against the Python package) | 500/500 identical |
| Windows path rules against the Python package (20 inputs x 2 modes) | 40/40 identical |
| `npm pack --dry-run` | 16 files, 9.2 kB |
| npm name `osc7577` | free on 5 Dec (registry returns 404) |

## Not tested
- A live Rex or herdr terminal.
- A real Windows run.
- Node 20. The built package targets Node 20 or later. The tests run `.ts` directly, so they need Node 22.18 or later; CI covers 22 and 24.
- `resumeArgv` under pnpm or bun bin layouts. Only npm-style symlinked bins were tested.

## Your steps (about 15 min)
1. `tar xzf osc7577-js.tar.gz && cd osc7577-js`, then `gh repo create ysskrishna/osc7577-js --public --source . --push`. (3 min)
2. The first publish is done by hand, because npm trusted publishing can only be linked to a package that already exists: `npm ci && npm run build && npm publish --access public`. This needs your npm login and 2FA. (5 min)
3. On npmjs.com, open osc7577, then Settings, then Trusted publishing, and pick GitHub Actions with repo `ysskrishna/osc7577-js` and workflow `publish.yml`. Later releases are then `git tag v0.1.1 && git push --tags`. (5 min)
4. Optional: link this package from the Python osc7577 README. (2 min)

Nothing was pushed, published or posted.
