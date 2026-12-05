# Changelog

All notable changes to `osc7577` are documented here.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-05

First release. Implements the Program Resume Protocol, revision 0.6 (2026-12-01).

### Added

- `report()`, `clear()` and `supported()` to send OSC 7577 reports to the terminal, a no-op when `OSC7577_TOKEN` is not set
- `encode()`, `buildBody()` and `computeMac()` to build a report, with every spec check run before anything is written
- `verify()` with `Ignored` and `Rejected` errors, for terminal authors and tests
- `resumeArgv()` to report a stable command for a Node CLI instead of a versioned script path
- `scrubEnv()` and `scrubProcessEnv()` to keep the token out of child processes
- Windows path rules from revision 0.6: `isAbsolute()`, `isBareCommand()` and a `windows` option on `encode()`, `buildBody()` and `verify()`
- `osc7577` CLI with `check`, `report`, `clear` and `verify`

[0.1.0]: https://github.com/ysskrishna/osc7577-js/releases/tag/v0.1.0
