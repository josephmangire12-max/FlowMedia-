#!/usr/bin/env python3
"""CI guard: the app script must parse, and no secret may be committed."""
import os, re, subprocess, sys, tempfile

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
bad = 0
html = open(os.path.join(root, "index.html"), encoding="utf-8").read()
m = [x for x in re.findall(r"<script>\n(.*?)</script>", html, re.S) if "const $=" in x]
if not m:
    print("FAIL app script not found"); sys.exit(1)
with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as f:
    f.write(m[0])
r = subprocess.run(["node", "--check", f.name], capture_output=True, text=True)
print(("ok   " if r.returncode == 0 else "FAIL ") + "app script syntax")
bad += r.returncode != 0
# secrets: the videos-API key, private keys, and a committed .env
pats = [(re.compile(r"hf_[0-9a-f]{32,}"), "videos-API key"), (re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"), "private key")]
skip = {".git", "node_modules", "android"}
for d, dirs, files in os.walk(root):
    dirs[:] = [x for x in dirs if x not in skip]
    for n in files:
        p = os.path.join(d, n)
        rel = os.path.relpath(p, root)
        if n == ".env" or (n.startswith(".env.") and n != ".env.example"):
            print("FAIL secret file committed:", rel); bad += 1; continue
        try:
            t = open(p, encoding="utf-8").read()
        except (UnicodeDecodeError, OSError):
            continue
        for rx, what in pats:
            if rx.search(t):
                print("FAIL", what, "found in", rel); bad += 1
print("ok   no secrets found" if not bad else "secret/syntax problems: %d" % bad)
sys.exit(1 if bad else 0)
