// Absolute paths and bare command names (spec rev 0.6).
// Paths in a report are paths on the system where the program and the terminal run.
// POSIX: absolute means it starts with "/".
// Windows: absolute means a drive letter plus a separator (C:\x, C:/x) or a network share (\\server\share);
// \x, /x, C:x and /C:/x are not absolute. A bare command name has no "/", no "\" and no drive letter.

const WIN_ABS_RE = /^(?:[A-Za-z]:[\\/]|\\\\[^\\/]+[\\/][^\\/]+)/;
const DRIVE_RE = /^[A-Za-z]:/;

/** Resolve the windows flag: undefined means the platform this code runs on. */
export function onWindows(windows?: boolean): boolean {
  return windows ?? process.platform === "win32";
}

export function isAbsolute(path: string, windows?: boolean): boolean {
  return onWindows(windows) ? WIN_ABS_RE.test(path) : path.startsWith("/");
}

export function isBareCommand(name: string, windows?: boolean): boolean {
  if (onWindows(windows)) return !name.includes("/") && !name.includes("\\") && !DRIVE_RE.test(name);
  return !name.includes("/");
}
