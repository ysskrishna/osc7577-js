import json, os, random, subprocess, sys
sys.path.insert(0, os.environ.get("OSC7577_PY", "../osc7577"))
from osc7577 import encode
random.seed(7)
alpha = "abcXYZ019 -_./~=:,é✓漢"
cases = []
for i in range(500):
    argv = [random.choice(["nvim", "/usr/bin/claude", "opencode", "pi"])] + ["".join(random.choice(alpha) for _ in range(random.randint(0, 12))) for _ in range(random.randint(0, 6))]
    cwd = random.choice([None, "/home/u/proj", "/tmp/✓ dir"])
    cases.append({"pid": random.randint(1, 99999), "time": random.randint(1, 2**31), "argv": argv, "cwd": cwd, "clear": random.random() < 0.1})
expected = [encode(token="dummy-token-replace-me", pid=c["pid"], time=c["time"], clear=True) if c["clear"] else encode(token="dummy-token-replace-me", pid=c["pid"], time=c["time"], argv=c["argv"], cwd=c["cwd"]) for c in cases]
js = subprocess.run(["node", "-e", """
import('./dist/index.js').then(m => { const cs = JSON.parse(require('fs').readFileSync(0,'utf8'));
process.stdout.write(JSON.stringify(cs.map(c => c.clear ? m.encode({token:'dummy-token-replace-me', pid:c.pid, time:c.time, clear:true}) : m.encode({token:'dummy-token-replace-me', pid:c.pid, time:c.time, argv:c.argv, cwd: c.cwd ?? undefined})))); });
"""], input=json.dumps(cases), capture_output=True, text=True, check=True)
got = json.loads(js.stdout)
same = sum(a == b for a, b in zip(expected, got))
print(f"python vs js: {same}/{len(cases)} identical")
assert same == len(cases)
