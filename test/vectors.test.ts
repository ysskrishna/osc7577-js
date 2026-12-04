// Spec rev 0.6 examples, token dummy-token-replace-me (each mac is the spec's published hash).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { BEL, Ignored, Rejected, buildBody, computeMac, encode, verify } from "../src/index.ts";

const TOKEN = "dummy-token-replace-me";
const T0 = 1795543200;
const NVIM = ["nvim", "-S", "/home/user/.local/state/nvim/sessions/8f2c1d.vim"];

test("nvim report matches the spec", () => {
  assert.equal(
    encode({ token: TOKEN, pid: 74877, time: T0, argv: NVIM }),
    "\x1b]7577;pid=74877:time=1795543200:argv=bnZpbQ==,LVM=," +
      "L2hvbWUvdXNlci8ubG9jYWwvc3RhdGUvbnZpbS9zZXNzaW9ucy84ZjJjMWQudmlt" +
      ":mac=9dbb99bfb856749a87563839d7ce9062818d78cf25909db93f309e0cd3b1909b\x1b\\",
  );
});

test("clear matches the spec", () => {
  assert.ok(encode({ token: TOKEN, pid: 74877, time: T0, clear: true }).endsWith(":mac=c30603369f98fef581a4098be889175b0c74f0641e49f8b25f4326cb38f97c93\x1b\\"));
});

test("resume-wrap matches the spec", () => {
  const seq = encode({ token: TOKEN, pid: 90412, time: T0, argv: ["resume-wrap", "ssh", "devbox"] });
  assert.ok(seq.includes("argv=cmVzdW1lLXdyYXA=,c3No,ZGV2Ym94"));
  assert.ok(seq.endsWith(":mac=e76149d0ba54a83570ffab0583867dacdfa23928ba9d18604f0badea88b62b65\x1b\\"));
});

test("mac is sha256 of body:token", () => {
  const body = "pid=74877:time=1795543200:clear=1";
  assert.equal(computeMac(body, TOKEN), createHash("sha256").update(`${body}:${TOKEN}`).digest("hex"));
});

test("round trip through verify", () => {
  const rep = verify(encode({ token: TOKEN, pid: 74877, time: T0, argv: NVIM, cwd: "/home/user" }), TOKEN, { now: T0 });
  assert.deepEqual(rep.argv, NVIM);
  assert.equal(rep.cwd, "/home/user");
  assert.equal(rep.pid, 74877);
});

test("the token never appears in output", () => {
  assert.ok(!encode({ token: TOKEN, pid: 1, time: T0, argv: ["vim"] }).includes(TOKEN));
});

const withMac = (head: string) => `${head}:mac=${computeMac(head, TOKEN)}`;

const table: [string, typeof Ignored | typeof Rejected][] = [
  ["pid=74877:time=T:argv=bnZpbQ==:mac=" + "0".repeat(64), Ignored],
  ["pid=74877:time=T:argv=bnZpbQ==", Ignored],
  ["pid=74877:time=1000000000:argv=bnZpbQ==:MAC", Ignored],
  ["pid=74877:argv=bnZpbQ==:MAC", Ignored],
  ["pid=74877:time=T:argv=Li9ydW4uc2g=:MAC", Rejected],
  ["pid=74877:time=T:argv=bnZpbQ==:clear=1:MAC", Rejected],
  ["pid=74877:time=T:argv=bnZpbQ==:cwd=cHJvamVjdA==:MAC", Rejected],
  ["pid=74877:time=T:argv=bnZpbQ==:need=later:MAC", Rejected],
  ["pid=74877:time=T:argv=:MAC", Rejected],
  ["pid=74877:pid=1:time=T:argv=bnZpbQ==:MAC", Rejected],
];
for (const [raw, exc] of table) {
  test(`spec invalid table: ${raw.slice(0, 48)} -> ${exc.name}`, () => {
    let body = raw.replace("time=T", `time=${T0}`);
    if (body.endsWith(":MAC")) body = withMac(body.slice(0, -4));
    assert.throws(() => verify(body, TOKEN, { now: T0 }), exc);
  });
}

test("mac not last is ignored", () => {
  const head = `pid=74877:time=${T0}:argv=bnZpbQ==`;
  assert.throws(() => verify(`mac=${computeMac(head, TOKEN)}:${head}`, TOKEN, { now: T0 }), Ignored);
});

test("unknown keys are kept as extra", () => {
  const rep = verify(withMac(`pid=7:time=${T0}:argv=bnZpbQ==:later=x`), TOKEN, { now: T0 });
  assert.deepEqual(rep.argv, ["nvim"]);
  assert.deepEqual(rep.extra, { later: "x" });
});

test("unpadded base64 is accepted", () => {
  assert.deepEqual(verify(withMac(`pid=7:time=${T0}:argv=bnZpbQ,LVM`), TOKEN, { now: T0 }).argv, ["nvim", "-S"]);
});

test("bad base64 and bad UTF-8 are rejected", () => {
  assert.throws(() => verify(withMac(`pid=7:time=${T0}:argv=b`), TOKEN, { now: T0 }), Rejected);
  assert.throws(() => verify(withMac(`pid=7:time=${T0}:argv=/w==`), TOKEN, { now: T0 }), Rejected);
  assert.throws(() => verify(withMac(`pid=7:time=${T0}:argv=bnZpbQ=`), TOKEN, { now: T0 }), Rejected);
});

test("a decoded control character is rejected", () => {
  const esc = Buffer.from("vim\x1b").toString("base64");
  assert.throws(() => verify(withMac(`pid=7:time=${T0}:argv=${esc}`), TOKEN, { now: T0 }), Rejected);
});

test("empty inner argument survives", () => {
  assert.deepEqual(verify(encode({ token: TOKEN, pid: 7, time: T0, argv: ["printf", "", "x"] }), TOKEN, { now: T0 }).argv, ["printf", "", "x"]);
});

test("BEL terminator", () => {
  assert.deepEqual(verify(encode({ token: TOKEN, pid: 7, time: T0, argv: ["vim"], terminator: BEL }), TOKEN, { now: T0 }).argv, ["vim"]);
});

test("unterminated sequence is ignored", () => {
  const seq = encode({ token: TOKEN, pid: 7, time: T0, argv: ["vim"] });
  assert.throws(() => verify(seq.slice(0, -2), TOKEN, { now: T0 }), Ignored);
});

test("buildBody has no mac", () => {
  assert.equal(buildBody({ pid: 5, time: T0, clear: true }), `pid=5:time=${T0}:clear=1`);
});

test("unicode arguments round trip", () => {
  const argv = ["vim", "/tmp/naïve résumé ✓.txt"];
  assert.deepEqual(verify(encode({ token: TOKEN, pid: 7, time: T0, argv }), TOKEN, { now: T0 }).argv, argv);
});

test("lazygit cwd report matches the spec", () => {
  const seq = encode({ token: TOKEN, pid: 74877, time: T0, argv: ["lazygit"], cwd: "/home/user/src/project" });
  assert.equal(
    seq,
    "\x1b]7577;pid=74877:time=1795543200:argv=bGF6eWdpdA==:cwd=L2hvbWUvdXNlci9zcmMvcHJvamVjdA==" +
      ":mac=35cb909805c380336efd3689a125acc774a9dec8422a1d21492ebec06ca758e1\x1b\\",
  );
  assert.equal(verify(seq, TOKEN, { now: T0 }).cwd, "/home/user/src/project");
});
