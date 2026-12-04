import { test } from "node:test";
import assert from "node:assert/strict";
import { MIN_ARGV_LIMIT, ReportError, encode } from "../src/index.ts";

const TOKEN = "dummy-token-replace-me";
const T0 = 1795543200;
const bad = (opts: Parameters<typeof encode>[0]) => assert.throws(() => encode(opts), ReportError);

test("token shape is checked", () => {
  bad({ token: "short", pid: 1, time: T0, argv: ["vim"] });
  bad({ token: "x".repeat(65), pid: 1, time: T0, argv: ["vim"] });
  bad({ token: "has space in it 1234567890", pid: 1, time: T0, argv: ["vim"] });
});
test("argv rules", () => {
  bad({ token: TOKEN, pid: 1, time: T0, argv: [] });
  bad({ token: TOKEN, pid: 1, time: T0, argv: [""] });
  bad({ token: TOKEN, pid: 1, time: T0, argv: ["./run.sh"] });
  bad({ token: TOKEN, pid: 1, time: T0, argv: ["-x"] });
  bad({ token: TOKEN, pid: 1, time: T0, argv: ["vim", "a\nb"] });
  bad({ token: TOKEN, pid: 1, time: T0, argv: ["vim", "\u009b"] });
});
test("exactly one of argv and clear", () => {
  bad({ token: TOKEN, pid: 1, time: T0 });
  bad({ token: TOKEN, pid: 1, time: T0, argv: ["vim"], clear: true });
});
test("cwd must be absolute", () => bad({ token: TOKEN, pid: 1, time: T0, argv: ["vim"], cwd: "project" }));
test("pid and time must be positive integers", () => {
  bad({ token: TOKEN, pid: 0, time: T0, argv: ["vim"] });
  bad({ token: TOKEN, pid: 1.5, time: T0, argv: ["vim"] });
  bad({ token: TOKEN, pid: 1, time: -3, argv: ["vim"] });
});
test("size limits", () => {
  bad({ token: TOKEN, pid: 1, time: T0, argv: ["vim", ...Array(MIN_ARGV_LIMIT).fill("a")] });
  bad({ token: TOKEN, pid: 1, time: T0, argv: ["vim", "a".repeat(2000)] });
  assert.ok(encode({ token: TOKEN, pid: 1, time: T0, argv: ["vim", "a".repeat(2000)], strictLimits: false }).length > 2048);
});
test("default pid and time", () => {
  const seq = encode({ token: TOKEN, argv: ["vim"] });
  assert.ok(seq.includes(`pid=${process.pid}:`));
  const t = Number(/time=(\d+)/.exec(seq)![1]);
  assert.ok(Math.abs(t - Date.now() / 1000) < 5);
});
