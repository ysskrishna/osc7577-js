# osc7577

Program Resume Protocol (OSC 7577) for Node.js CLIs, TUIs and coding agents.

When the terminal restarts (an update, a crash, a reboot), a terminal that speaks OSC 7577, such as Rex or herdr, reopens each pane with the command your program reported, in the right directory. This package builds, sends and verifies those reports so you don't have to read the spec.

- Zero dependencies, ESM, typed. Node 20 or newer.
- Matches the four published spec rev 0.6 test vectors byte for byte.
- Produces the same bytes as the Python [osc7577](https://pypi.org/project/osc7577/) package (500/500 random cases).
- Ships a terminal-side `verify()` for terminal authors, and a small CLI for shell scripts and hooks.

## Install

```sh
npm install osc7577
```

## Use it in a CLI or TUI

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

### Why `resumeArgv()`

A Node program's own `process.argv` starts with the node binary and a versioned script path such as `.../lib/node_modules/mytool/2.3.1/dist/cli.js`, which breaks after the next upgrade. `resumeArgv("mytool", args)` returns `["mytool", ...args]` when `mytool` on `PATH` resolves to the running script, and absolute node + script paths otherwise.

## CLI

```sh
osc7577 check                                  # exit 0 if the terminal supports OSC 7577
osc7577 report [--cwd DIR] [--pid N] -- CMD ARGS   # pid defaults to the calling shell
osc7577 clear [--pid N]
osc7577 verify TOKEN < report.txt              # print a report as JSON (for terminal authors)
```

## Terminal authors

```ts
import { verify, Ignored, Rejected } from "osc7577";
try {
  const r = verify(sequence, token);    // { pid, time, argv?, cwd?, clear, extra }
} catch (e) {
  if (e instanceof Ignored) { /* bad mac, stale time: no effect */ }
  if (e instanceof Rejected) { /* verified but invalid: drop this owner's records */ }
}
```

## Windows paths (rev 0.6)

On Windows, `C:\...`, `C:/...` and `\\server\share\...` are absolute; `\code`, `/code`, `C:code` and `/C:/...` are not, and a bare command has no `/`, `\` or drive letter. `encode()`, `buildBody()` and `verify()` take `windows` (default: the running platform); `isAbsolute()` and `isBareCommand()` are exported.

## Spec

[Program Resume Protocol, rev 0.6](https://www.superlogical.com/rex/docs/build/program-resume) (2026-12-01). The mac is `sha256(body + ":" + token)` in lowercase hex, exactly as the spec defines.

## License

MIT
