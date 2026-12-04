// Spec rev 0.6: absolute paths and bare command names on Windows.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Rejected, ReportError, encode, isAbsolute, isBareCommand, verify } from "../src/index.ts";

const TOKEN = "dummy-token-replace-me";
const T0 = 1795543200;

test("windows absolute paths", () => {
  for (const p of ["C:\\Users\\me\\code", "C:/Users/me/code", "d:\\x", "\\\\server\\share\\code", "\\\\server\\share"]) {
    assert.equal(isAbsolute(p, true), true, p);
  }
  for (const p of ["\\code", "/code", "C:code", "/C:/Users/me/code", "code", "\\\\server", ""]) {
    assert.equal(isAbsolute(p, true), false, p);
  }
});
test("windows bare command names", () => {
  assert.equal(isBareCommand("nvim", true), true);
  assert.equal(isBareCommand("nvim.exe", true), true);
  assert.equal(isBareCommand("bin\\nvim", true), false);
  assert.equal(isBareCommand("bin/nvim", true), false);
  assert.equal(isBareCommand("C:nvim", true), false);
});
test("posix rules unchanged", () => {
  assert.equal(isAbsolute("/home/me", false), true);
  assert.equal(isAbsolute("C:\\Users\\me", false), false);
  assert.equal(isBareCommand("bin\\nvim", false), true);
});
test("windows report round trip", () => {
  const seq = encode({ token: TOKEN, pid: 7, time: T0, argv: ["C:\\Program Files\\Neovim\\bin\\nvim.exe", "-S", "x.vim"], cwd: "C:\\Users\\me\\code", windows: true });
  const rep = verify(seq, TOKEN, { now: T0, windows: true });
  assert.ok(rep.argv![0]!.endsWith("nvim.exe"));
  assert.equal(rep.cwd, "C:\\Users\\me\\code");
});
test("windows unreportable commands and directories", () => {
  const cases: [string[], string | undefined][] = [
    [["bin\\tool"], undefined], [["C:tool"], undefined], [["/C:/x/tool"], undefined],
    [["vim"], "\\code"], [["vim"], "C:code"], [["vim"], "/code"],
  ];
  for (const [argv, cwd] of cases) {
    assert.throws(() => encode({ token: TOKEN, pid: 7, time: T0, argv, ...(cwd ? { cwd } : {}), windows: true }), ReportError);
  }
});
test("windows verify rejects a drive-relative cwd", () => {
  const seq = encode({ token: TOKEN, pid: 7, time: T0, argv: ["vim"], cwd: "/code", windows: false });
  assert.throws(() => verify(seq, TOKEN, { now: T0, windows: true }), Rejected);
});
