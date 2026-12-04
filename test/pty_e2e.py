"""End to end: run the built CLI under a real pty and check what reaches the terminal."""
import os, pty, sys, json, subprocess, select

TOKEN = "dummy-token-replace-me"
here = os.path.dirname(os.path.abspath(__file__))
cli = os.path.join(here, "..", "dist", "cli.js")
env = dict(os.environ, OSC7577_TOKEN=TOKEN)

def run(*args):
    pid, fd = pty.fork()
    if pid == 0:
        os.execvpe("node", ["node", cli, *args], env)
    out = b""
    while True:
        r, _, _ = select.select([fd], [], [], 5)
        if not r:
            break
        try:
            chunk = os.read(fd, 4096)
        except OSError:
            break
        if not chunk:
            break
        out += chunk
    _, status = os.waitpid(pid, 0)
    return os.waitstatus_to_exitcode(status), out.decode()

code, out = run("report", "--pid", "4242", "--", "nvim", "-S", "/tmp/s.vim")
assert code == 0, (code, out)
start = out.index("\x1b]7577;")
seq = out[start: out.index("\x1b\\", start) + 2]
verified = subprocess.run(["node", cli, "verify", TOKEN], input=seq, capture_output=True, text=True, check=True)
rep = json.loads(verified.stdout)
assert rep["pid"] == 4242 and rep["argv"] == ["nvim", "-S", "/tmp/s.vim"] and rep["cwd"] == os.getcwd(), rep
code, out = run("clear", "--pid", "4242")
assert code == 0 and ":clear=1:mac=" in out, (code, out)
code, out = run("report", "--", "./relative.sh")
assert code == 1 and ":clear=1:mac=" in out, (code, out)
no_tok = subprocess.run(["node", cli, "check"], env={k: v for k, v in env.items() if k != "OSC7577_TOKEN"})
assert no_tok.returncode == 2
print("pty e2e ok: report, verify, clear, unreportable->clear, check")
