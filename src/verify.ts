// Parse and verify an OSC 7577 report the way a terminal must (rev 0.6).
// Useful for terminal authors and for testing a program's reports.
import { computeMac, hasControl } from "./encode.ts";
import { isAbsolute, isBareCommand } from "./paths.ts";

const KEY_RE = /^[a-z]+$/;
const VALUE_RE = /^[A-Za-z0-9_.,+/=-]*$/;
const HEX_RE = /^[0-9a-f]{64}$/;
const INT_RE = /^[1-9][0-9]*$/;
const B64_RE = /^[A-Za-z0-9+/]*={0,2}$/;
export const KNOWN_KEYS: ReadonlySet<string> = new Set(["pid", "time", "argv", "cwd", "clear", "need", "mac"]);

/** The report has no effect (bad mac, stale time, cut short). */
export class Ignored extends Error {
  override name = "Ignored";
}
/** The report is verified but invalid; the terminal removes the owner's records. */
export class Rejected extends Error {
  override name = "Rejected";
}

export interface Report {
  pid: number;
  time: number;
  argv?: string[];
  cwd?: string;
  clear: boolean;
  extra: Record<string, string>;
}

/** Accept a whole sequence or a bare body; return the body. */
export function stripSequence(data: string): string {
  const intro = "\x1b]7577;";
  if (!data.startsWith(intro)) return data;
  const rest = data.slice(intro.length);
  if (rest.endsWith("\x1b\\")) return rest.slice(0, -2);
  if (rest.endsWith("\x07")) return rest.slice(0, -1);
  throw new Ignored("sequence is not terminated");
}

const utf8 = new TextDecoder("utf-8", { fatal: true });

function decode(value: string, what: string): string {
  const pad = (4 - (value.length % 4)) % 4;
  if (value.includes("=") && pad) throw new Rejected(`${what}: wrong padding`);
  const full = value + "=".repeat(pad);
  if (!B64_RE.test(full) || full.length % 4 === 1) throw new Rejected(`${what}: bad base64`);
  const raw = Buffer.from(full, "base64");
  if (raw.toString("base64") !== full) throw new Rejected(`${what}: bad base64`);
  let text: string;
  try {
    text = utf8.decode(raw);
  } catch {
    throw new Rejected(`${what}: bad UTF-8`);
  }
  if (hasControl(text)) throw new Rejected(`${what}: control character`);
  return text;
}

export interface VerifyOptions {
  /** Unix seconds; defaults to now. */
  now?: number;
  /** Allowed clock difference in seconds (default 60). */
  window?: number;
  /** Keys the terminal implements, for "need". */
  implemented?: ReadonlySet<string>;
  /** Apply Windows path rules (spec rev 0.6). Defaults to the running platform. */
  windows?: boolean;
}

export function verify(data: string, token: string, opts: VerifyOptions = {}): Report {
  const body = stripSequence(data);
  const at = body.lastIndexOf(":mac=");
  const mac = at < 0 ? "" : body.slice(at + 5);
  if (at < 0 || !HEX_RE.test(mac)) throw new Ignored("the report does not end with a mac");
  const head = body.slice(0, at);
  if (computeMac(head, token) !== mac) throw new Ignored("the mac does not match");
  const pairs = new Map<string, string>();
  for (const pair of head.split(":")) {
    const eq = pair.indexOf("=");
    const key = eq < 0 ? pair : pair.slice(0, eq);
    const value = eq < 0 ? "" : pair.slice(eq + 1);
    if (key === "mac") throw new Ignored("the mac is not the last key");
    if (eq < 0 || !KEY_RE.test(key) || !VALUE_RE.test(value)) throw new Rejected(`malformed pair ${JSON.stringify(pair)}`);
    if (pairs.has(key)) throw new Rejected(`key ${JSON.stringify(key)} repeats`);
    pairs.set(key, value);
  }
  const when = pairs.get("time");
  if (when === undefined || !INT_RE.test(when)) throw new Ignored("no valid time");
  const clock = opts.now ?? Math.floor(Date.now() / 1000);
  if (Math.abs(Number(when) - clock) > (opts.window ?? 60)) throw new Ignored("time is outside the window");
  const pid = pairs.get("pid");
  if (pid === undefined || !INT_RE.test(pid)) throw new Rejected("no valid pid");
  const need = pairs.get("need");
  if (need !== undefined) {
    const implemented = opts.implemented ?? KNOWN_KEYS;
    const missing = need.split(",").filter((k) => !implemented.has(k));
    if (missing.length) throw new Rejected(`needs unimplemented keys ${missing.join(",")}`);
  }
  const hasArgv = pairs.has("argv");
  const hasClear = pairs.has("clear");
  if (hasArgv === hasClear) throw new Rejected("a report has exactly one of argv and clear");
  if (hasClear) {
    if (pairs.get("clear") !== "1") throw new Rejected("clear must be 1");
    return { pid: Number(pid), time: Number(when), clear: true, extra: {} };
  }
  const rawArgv = pairs.get("argv")!;
  if (rawArgv === "") throw new Rejected("argv is empty");
  const argv = rawArgv.split(",").map((v) => (v ? decode(v, "argv") : ""));
  const first = argv[0]!;
  if (first === "") throw new Rejected("the first argv element is empty");
  if (!isBareCommand(first, opts.windows) && !isAbsolute(first, opts.windows)) throw new Rejected("the first argv element is a relative path");
  if (first.startsWith("-")) throw new Rejected("a bare command name cannot start with '-'");
  let cwd: string | undefined;
  if (pairs.has("cwd")) {
    cwd = decode(pairs.get("cwd")!, "cwd");
    if (!isAbsolute(cwd, opts.windows)) throw new Rejected("cwd is a relative path");
  }
  const extra: Record<string, string> = {};
  for (const [k, v] of pairs) if (!KNOWN_KEYS.has(k)) extra[k] = v;
  const report: Report = { pid: Number(pid), time: Number(when), argv, clear: false, extra };
  if (cwd !== undefined) report.cwd = cwd;
  return report;
}
