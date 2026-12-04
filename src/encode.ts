// Build OSC 7577 (Program Resume Protocol, rev 0.6) report bodies and sequences.
import { createHash } from "node:crypto";
import { isAbsolute, isBareCommand } from "./paths.ts";

export const TOKEN_ENV = "OSC7577_TOKEN";
export const MIN_TOTAL_LIMIT = 2048;
export const MIN_ARGV_LIMIT = 64;
export const ST = "\x1b\\";
export const BEL = "\x07";

const TOKEN_RE = /^[A-Za-z0-9_-]{22,64}$/;
// C0, DEL and C1 controls are never allowed in a reported argument or directory.
const CONTROL_RE = /[\u0000-\u001f\u007f-\u009f]/;

/** The command or directory cannot be reported under the spec. */
export class ReportError extends Error {
  override name = "ReportError";
}

export function checkToken(token: unknown): string {
  if (typeof token !== "string" || !TOKEN_RE.test(token)) {
    throw new ReportError("token must be 22 to 64 characters of [A-Za-z0-9_-]");
  }
  return token;
}

export function hasControl(text: string): boolean {
  return CONTROL_RE.test(text);
}

function b64(text: string): string {
  if (hasControl(text)) throw new ReportError(`control character in ${JSON.stringify(text)}; send clear() instead`);
  return Buffer.from(text, "utf8").toString("base64");
}

export function checkArgv(argv: readonly string[], windows?: boolean): string[] {
  const items = [...argv];
  if (items.length === 0) throw new ReportError("argv needs at least one element");
  if (items.some((a) => typeof a !== "string")) throw new ReportError("argv elements must be strings");
  const first = items[0]!;
  if (first === "") throw new ReportError("the first argv element cannot be empty");
  if (!isBareCommand(first, windows) && !isAbsolute(first, windows)) {
    throw new ReportError(`${JSON.stringify(first)} is a relative path; use a bare command name or an absolute path`);
  }
  if (first.startsWith("-")) throw new ReportError(`a bare command name cannot start with '-': ${JSON.stringify(first)}`);
  return items;
}

export function checkCwd(cwd: string, windows?: boolean): string {
  if (!isAbsolute(cwd, windows)) throw new ReportError(`cwd must be an absolute path: ${JSON.stringify(cwd)}`);
  return cwd;
}

/** SHA-256 of body + ":" + token, as the spec defines (not an HMAC). */
export function computeMac(body: string, token: string): string {
  return createHash("sha256").update(`${body}:${token}`, "utf8").digest("hex");
}

export interface BodyOptions {
  pid?: number;
  argv?: readonly string[];
  cwd?: string;
  clear?: boolean;
  /** Unix seconds; defaults to now. */
  time?: number;
  /** Apply Windows path rules (spec rev 0.6). Defaults to the running platform. */
  windows?: boolean;
}

/** The body without the final ":mac=" pair. */
export function buildBody(opts: BodyOptions): string {
  const clear = opts.clear === true;
  if (clear === (opts.argv !== undefined)) throw new ReportError("a report has exactly one of argv and clear");
  const pid = opts.pid ?? process.pid;
  if (!Number.isInteger(pid) || pid < 1) throw new ReportError("pid must be a positive integer");
  const when = opts.time ?? Math.floor(Date.now() / 1000);
  if (!Number.isInteger(when) || when < 1) throw new ReportError("time must be a positive integer");
  const pairs = [`pid=${pid}`, `time=${when}`];
  if (clear) {
    pairs.push("clear=1");
  } else {
    pairs.push("argv=" + checkArgv(opts.argv!, opts.windows).map(b64).join(","));
    if (opts.cwd !== undefined) pairs.push("cwd=" + b64(checkCwd(opts.cwd, opts.windows)));
  }
  return pairs.join(":");
}

export interface EncodeOptions extends BodyOptions {
  token: string;
  terminator?: typeof ST | typeof BEL;
  /** Refuse reports larger than every terminal promises to accept (default true). */
  strictLimits?: boolean;
}

/** The full escape sequence: ESC ] 7577 ; body :mac=... ST */
export function encode(opts: EncodeOptions): string {
  checkToken(opts.token);
  const terminator = opts.terminator ?? ST;
  if (terminator !== ST && terminator !== BEL) throw new ReportError("terminator must be ESC \\ or BEL");
  const body = buildBody(opts);
  const seq = `\x1b]7577;${body}:mac=${computeMac(body, opts.token)}${terminator}`;
  if ((opts.strictLimits ?? true) && !opts.clear) {
    if (opts.argv && opts.argv.length > MIN_ARGV_LIMIT) {
      throw new ReportError(`argv has ${opts.argv.length} elements; terminals only promise ${MIN_ARGV_LIMIT}`);
    }
    const bytes = Buffer.byteLength(seq, "utf8");
    if (bytes > MIN_TOTAL_LIMIT) throw new ReportError(`report is ${bytes} bytes; terminals only promise ${MIN_TOTAL_LIMIT}`);
  }
  return seq;
}
