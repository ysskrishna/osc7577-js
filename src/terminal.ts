// Send OSC 7577 reports to the terminal and keep the token away from child processes.
import { closeSync, existsSync, openSync, realpathSync, statSync, writeSync } from "node:fs";
import { delimiter, isAbsolute, join } from "node:path";
import { checkToken, encode, ReportError, TOKEN_ENV } from "./encode.ts";

type Env = Readonly<Record<string, string | undefined>>;
/** Anything with a write(string) method, such as process.stderr or a test buffer. */
export interface Sink {
  write(chunk: string): unknown;
}

/** True when the terminal set OSC7577_TOKEN (the spec's only feature test). */
export function supported(env: Env = process.env): boolean {
  return Boolean(env[TOKEN_ENV]);
}

/** Copy of the environment without OSC7577_TOKEN, for child processes. */
export function scrubEnv(env: Env = process.env): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(env)) if (k !== TOKEN_ENV && v !== undefined) out[k] = v;
  return out;
}

/** Remove OSC7577_TOKEN from process.env so spawned children never inherit it. */
export function scrubProcessEnv(): void {
  delete process.env[TOKEN_ENV];
}

export interface SendOptions {
  pid?: number;
  token?: string;
  env?: Env;
  /** Write here instead of the controlling terminal. */
  stream?: Sink;
  /** Controlling terminal path (default /dev/tty). */
  ttyPath?: string;
}

function write(seq: string, opts: SendOptions): boolean {
  if (opts.stream) {
    opts.stream.write(seq);
    return true;
  }
  try {
    const fd = openSync(opts.ttyPath ?? "/dev/tty", "w");
    try {
      writeSync(fd, seq);
    } finally {
      closeSync(fd);
    }
    return true;
  } catch {
    if (process.stderr.isTTY) {
      process.stderr.write(seq);
      return true;
    }
    return false;
  }
}

function token(opts: SendOptions): string | undefined {
  const value = opts.token ?? (opts.env ?? process.env)[TOKEN_ENV];
  return value ? checkToken(value) : undefined;
}

/**
 * Tell the terminal how to resume this program. Returns false when the terminal
 * does not support OSC 7577. If the command cannot be reported (control
 * characters, too long), a clear is sent instead, so that an older command is
 * not resumed in its place, and ReportError is thrown.
 */
export function report(argv: readonly string[], opts: SendOptions & { cwd?: string } = {}): boolean {
  const tok = token(opts);
  if (tok === undefined) return false;
  let seq: string;
  try {
    seq = encode({ token: tok, pid: opts.pid, argv, cwd: opts.cwd });
  } catch (err) {
    if (err instanceof ReportError) write(encode({ token: tok, pid: opts.pid, clear: true }), opts);
    throw err;
  }
  return write(seq, opts);
}

/** Remove this program's record (send it on a normal quit). */
export function clear(opts: SendOptions = {}): boolean {
  const tok = token(opts);
  if (tok === undefined) return false;
  return write(encode({ token: tok, pid: opts.pid, clear: true }), opts);
}

function onPath(name: string, env: Env): string | undefined {
  for (const dir of (env.PATH ?? "").split(delimiter)) {
    if (!dir) continue;
    const candidate = join(dir, name);
    try {
      if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
    } catch {
      // unreadable PATH entry
    }
  }
  return undefined;
}

function real(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
}

/**
 * The argv to report for a Node CLI. A Node program's own process.argv starts
 * with the node binary and a versioned script path, which breaks after an
 * upgrade. This returns [bin, ...args] when `bin` on PATH resolves to the
 * running script, else [absolute node, absolute script, ...args].
 */
export function resumeArgv(bin: string, args: readonly string[] = [], env: Env = process.env, script = process.argv[1]): string[] {
  const found = onPath(bin, env);
  if (found && (!script || real(found) === real(script))) return [bin, ...args];
  if (!script) return [process.execPath, ...args];
  const abs = isAbsolute(script) ? script : join(process.cwd(), script);
  return [process.execPath, real(abs), ...args];
}
