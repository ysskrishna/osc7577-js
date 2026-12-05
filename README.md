# OSC 7577 for Node.js

[![npm version](https://img.shields.io/npm/v/osc7577.svg?style=flat-square)](https://www.npmjs.com/package/osc7577)
[![CI](https://github.com/ysskrishna/osc7577-js/actions/workflows/ci.yml/badge.svg)](https://github.com/ysskrishna/osc7577-js/actions/workflows/ci.yml)
[![Node](https://img.shields.io/node/v/osc7577.svg?style=flat-square)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/github/license/ysskrishna/osc7577-js.svg?style=flat-square)](LICENSE)
[![npm downloads](https://img.shields.io/npm/dm/osc7577.svg?style=flat-square)](https://www.npmjs.com/package/osc7577)
[![Author site](https://img.shields.io/badge/author-ysskrishna.space-informational)](https://ysskrishna.space)
[![Context7](https://img.shields.io/badge/Context7-docs-18181B?style=flat-square)](https://context7.com/ysskrishna/osc7577-js)
[![Ask DeepWiki](https://img.shields.io/badge/DeepWiki-ask-18181B?style=flat-square)](https://deepwiki.com/ysskrishna/osc7577-js)

Program Resume Protocol (OSC 7577) for Node.js CLIs, TUIs and coding agents.

When the terminal restarts (an update, a crash, a reboot), a terminal that speaks OSC 7577, such as Rex or herdr, reopens each pane with the command your program reported, in the right directory. This package builds, sends and verifies those reports so you don't have to read the spec.

Also available for Python: [osc7577 on PyPI](https://pypi.org/project/osc7577/) ([repository](https://github.com/ysskrishna/osc7577)).

## Features

- **Report and clear**: `report(argv, { cwd })` and `clear()`, with the spec's token hash (`mac`) and `time`
- **Spec checks before sending**: relative paths, control characters, the 2048-byte and 64-argument limits. A command that cannot be reported sends a clear first, so an older command is never resumed in its place
- **Stable commands for Node CLIs**: `resumeArgv()` reports `mytool --resume ...` instead of a versioned script path
- **Token hygiene**: the token never appears in output; `scrubEnv()` and `scrubProcessEnv()` drop `OSC7577_TOKEN` for child processes
- **Verifier**: `verify()` checks a report the way a terminal must (ignored vs rejected), for terminal authors and tests
- **CLI**: `osc7577 check`, `report`, `clear` and `verify` for shell scripts and hooks
- **Windows paths (rev 0.6)**: `C:\...`, `C:/...` and `\\server\share` count as absolute
- **Zero dependencies**, ESM and typed. Matches every example in the spec byte for byte, and produces the same bytes as the Python package

## Installation

```bash
npm install osc7577
```

Requires Node.js 22 or later.

## Usage

### In a CLI or TUI

```ts
import { report, clear, resumeArgv, scrubProcessEnv } from "osc7577";

// Tell the terminal how to bring this session back.
report(resumeArgv("mytool", ["--resume", sessionId]), { cwd: process.cwd() });

// Before spawning children, keep the token to yourself.
scrubProcessEnv();

// On a normal quit, forget the record so the pane opens a plain shell.
process.on("exit", () => clear());
```

`report()` returns `false` and writes nothing when the terminal did not set `OSC7577_TOKEN`, so it is safe to call everywhere. If a command can't be reported (control characters, over the 2048-byte or 64-argument floor), it sends a clear first, so an older command is never resumed in its place, and throws `ReportError`.

#### Why `resumeArgv()`

A Node program's own `process.argv` starts with the node binary and a versioned script path such as `.../lib/node_modules/mytool/2.3.1/dist/cli.js`, which breaks after the next upgrade. `resumeArgv("mytool", args)` returns `["mytool", ...args]` when `mytool` on `PATH` resolves to the running script, and absolute node + script paths otherwise.

### CLI

```sh
osc7577 check                                  # exit 0 if the terminal supports OSC 7577
osc7577 report [--cwd DIR] [--pid N] -- CMD ARGS   # pid defaults to the calling shell
osc7577 clear [--pid N]
osc7577 verify TOKEN < report.txt              # print a report as JSON (for terminal authors)
osc7577 --help
```

### Terminal authors (verify)

```ts
import { verify, Ignored, Rejected } from "osc7577";
try {
  const r = verify(sequence, token);    // { pid, time, argv?, cwd?, clear, extra }
} catch (e) {
  if (e instanceof Ignored) { /* bad mac, stale time: no effect */ }
  if (e instanceof Rejected) { /* verified but invalid: drop this owner's records */ }
}
```

### Windows paths (rev 0.6)

On Windows, `C:\...`, `C:/...` and `\\server\share\...` are absolute; `\code`, `/code`, `C:code` and `/C:/...` are not, and a bare command has no `/`, `\` or drive letter. `encode()`, `buildBody()` and `verify()` take `windows` (default: the running platform); `isAbsolute()` and `isBareCommand()` are exported.

## Spec

[Program Resume Protocol, rev 0.6](https://www.superlogical.com/rex/docs/build/program-resume) (2026-12-01). The mac is `sha256(body + ":" + token)` in lowercase hex, exactly as the spec defines.

## Built and maintained by

osc7577 is built and maintained by:

| | Name | GitHub | Role |
|---|------|--------|------|
| <img src="https://github.com/ysskrishna.png?size=120" width="60" height="60" alt="Y. Siva Sai Krishna"> | **Y. Siva Sai Krishna** | [@ysskrishna](https://github.com/ysskrishna) | Creator |

## Changelog

See [CHANGELOG](CHANGELOG.md) for release history.

## Support

If you find this project helpful:

- ⭐ Star the repository
- 🐛 [Report issues](https://github.com/ysskrishna/osc7577-js/issues)
- 🔀 Submit pull requests
- 💝 [Sponsor on GitHub](https://github.com/sponsors/ysskrishna)

## License

MIT © [Y. Siva Sai Krishna](https://github.com/ysskrishna) - see [LICENSE](LICENSE) for details.

---

<p align="left">
  <a href="https://github.com/ysskrishna">Author's GitHub</a> •
  <a href="https://linkedin.com/in/ysskrishna">Author's LinkedIn</a> •
  <a href="https://ysskrishna.space">Author's site</a> •
  <a href="https://www.npmjs.com/package/osc7577">npm package</a> •
  <a href="https://pypi.org/project/osc7577/">Python package</a> •
  <a href="https://github.com/ysskrishna/osc7577-js">repository</a> •
  <a href="https://github.com/ysskrishna/osc7577-js/issues">Report Issues</a>
</p>
