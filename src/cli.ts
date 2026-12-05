#!/usr/bin/env node
// osc7577 report [--cwd DIR] -- CMD [ARGS...]   tell the terminal how to resume CMD
// osc7577 clear                                  forget this shell's record
// osc7577 check                                  exit 0 when the terminal supports OSC 7577
// osc7577 verify TOKEN < report                  print a report as JSON (for terminal authors)
// osc7577 --help                                 print usage
import { readFileSync } from "node:fs";
import { ReportError } from "./encode.ts";
import { clear, report, supported } from "./terminal.ts";
import { Ignored, Rejected, verify } from "./verify.ts";

const USAGE = "usage: osc7577 report [--cwd DIR] [--pid N] -- CMD [ARGS...] | clear [--pid N] | check | verify TOKEN";

function main(argv: string[]): number {
  const [cmd, ...rest] = argv;
  let pid: number | undefined;
  let cwd: string | undefined;
  const take = (): string[] => {
    const out: string[] = [];
    for (let i = 0; i < rest.length; i++) {
      const a = rest[i]!;
      if (a === "--") return [...out, ...rest.slice(i + 1)];
      if (a === "--pid") pid = Number(rest[++i]);
      else if (a === "--cwd") cwd = rest[++i];
      else out.push(a);
    }
    return out;
  };
  // The shell that runs this CLI is the program to resume, so default to the parent pid.
  const owner = () => pid ?? process.ppid;
  try {
    switch (cmd) {
      case "-h":
      case "--help":
      case "help":
        process.stdout.write(USAGE + "\n");
        return 0;
      case "report": {
        const command = take();
        if (!command.length) break;
        return report(command, { pid: owner(), cwd: cwd ?? process.cwd() }) ? 0 : 2;
      }
      case "clear":
        take();
        return clear({ pid: owner() }) ? 0 : 2;
      case "check":
        return supported() ? 0 : 2;
      case "verify": {
        const tok = rest[0];
        if (!tok) break;
        const data = readFileSync(0, "utf8").replace(/\n$/, "");
        process.stdout.write(JSON.stringify(verify(data, tok)) + "\n");
        return 0;
      }
    }
  } catch (err) {
    if (err instanceof ReportError || err instanceof Ignored || err instanceof Rejected) {
      process.stderr.write(`osc7577: ${err.name}: ${err.message}\n`);
      return 1;
    }
    throw err;
  }
  process.stderr.write(USAGE + "\n");
  return 64;
}

process.exitCode = main(process.argv.slice(2));
