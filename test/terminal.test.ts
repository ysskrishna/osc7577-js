import { test } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, mkdtempSync, mkdirSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ReportError, clear, report, resumeArgv, scrubEnv, supported, verify } from "../src/index.ts";

const TOKEN = "dummy-token-replace-me";
const sink = () => { const out: string[] = []; return { out, write: (s: string) => out.push(s) }; };

test("supported reads OSC7577_TOKEN", () => {
  assert.equal(supported({}), false);
  assert.equal(supported({ OSC7577_TOKEN: TOKEN }), true);
});
test("scrubEnv drops only the token", () => {
  assert.deepEqual(scrubEnv({ OSC7577_TOKEN: TOKEN, HOME: "/h" }), { HOME: "/h" });
});
test("report is a no-op without a token", () => {
  const s = sink();
  assert.equal(report(["vim"], { env: {}, stream: s }), false);
  assert.equal(s.out.length, 0);
});
test("report writes a verifiable sequence", () => {
  const s = sink();
  assert.equal(report(["vim", "x"], { env: { OSC7577_TOKEN: TOKEN }, stream: s, pid: 42, cwd: "/tmp" }), true);
  const rep = verify(s.out[0]!, TOKEN);
  assert.deepEqual([rep.pid, rep.argv, rep.cwd], [42, ["vim", "x"], "/tmp"]);
});
test("an unreportable command sends a clear, then throws", () => {
  const s = sink();
  assert.throws(() => report(["vim", "a\nb"], { env: { OSC7577_TOKEN: TOKEN }, stream: s, pid: 42 }), ReportError);
  assert.equal(s.out.length, 1);
  assert.equal(verify(s.out[0]!, TOKEN).clear, true);
});
test("clear writes a clear", () => {
  const s = sink();
  assert.equal(clear({ token: TOKEN, stream: s, pid: 9 }), true);
  assert.deepEqual(verify(s.out[0]!, TOKEN), { pid: 9, time: verify(s.out[0]!, TOKEN).time, clear: true, extra: {} });
});
test("a malformed token throws instead of writing", () => {
  assert.throws(() => clear({ token: "nope", stream: sink() }), ReportError);
});
test("report writes to a tty path", () => {
  const dir = mkdtempSync(join(tmpdir(), "osc7577-"));
  const f = join(dir, "tty");
  writeFileSync(f, "");
  assert.equal(report(["vim"], { token: TOKEN, ttyPath: f, pid: 3 }), true);
});
test("resumeArgv prefers the bin on PATH when it is the running script", () => {
  const dir = mkdtempSync(join(tmpdir(), "osc7577-bin-"));
  const lib = join(dir, "lib", "mytool", "2.3.1");
  mkdirSync(lib, { recursive: true });
  const script = join(lib, "cli.js");
  writeFileSync(script, "#!/usr/bin/env node\n");
  chmodSync(script, 0o755);
  const bin = join(dir, "bin");
  mkdirSync(bin);
  // npm installs bins as symlinks to the versioned script
  symlinkSync(script, join(bin, "mytool"));
  assert.deepEqual(resumeArgv("mytool", ["--resume", "abc"], { PATH: bin }, script), ["mytool", "--resume", "abc"]);
  // not on PATH: absolute node + absolute real script (tmpdir is itself a symlink on macOS)
  const realScript = realpathSync(script);
  assert.deepEqual(resumeArgv("mytool", ["--resume"], { PATH: "" }, script), [process.execPath, realScript, "--resume"]);
  // a different program with the same name on PATH is not trusted
  const other = join(dir, "other");
  mkdirSync(other);
  writeFileSync(join(other, "mytool"), "");
  assert.deepEqual(resumeArgv("mytool", [], { PATH: other }, script), [process.execPath, realScript]);
});
