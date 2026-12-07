#!/usr/bin/env python3
"""Tests the videos API step by step and tells you where it is slow or blocked.
Run:  python3 check_api.py     (Windows: python check_api.py)"""
import os, re, socket, ssl, sys, time, urllib.parse

ROOT = os.path.dirname(os.path.abspath(__file__))
cfg = open(os.path.join(ROOT, "config.js"), encoding="utf-8").read()
g = lambda k: (re.search(r'%s\s*:\s*"([^"]*)"' % k, cfg) or [None, ""])[1]
BASE, KEY = g("apiBase"), os.environ.get("FLOW_API_KEY", "")
if not KEY:   # same places server.py looks: .env file, then a key written in config.js
    try:
        for line in open(os.path.join(ROOT, ".env"), encoding="utf-8"):
            if line.strip().startswith("FLOW_API_KEY="):
                KEY = line.split("=", 1)[1].split(" #")[0].strip().strip('"').strip("'")
    except OSError:
        pass
KEY = KEY or (re.search(r'apiKey\s*:\s*"(hf_[^"]*)"', cfg) or [None, ""])[1]
u = urllib.parse.urlparse(BASE)
host, port = u.hostname, u.port or (443 if u.scheme == "https" else 80)


def step(name, fn):
    t = time.time()
    try:
        r = fn()
        print("  OK   %-22s %.2fs  %s" % (name, time.time() - t, r if r else ""))
        return r if r is not None else True
    except Exception as e:
        print("  FAIL %-22s %.2fs  %s: %s" % (name, time.time() - t, type(e).__name__, e))
        return None


print("API:", BASE, "| key:", "set" if KEY else "MISSING", "\n")
ip = step("DNS lookup", lambda: socket.getaddrinfo(host, port)[0][4][0])
if not ip:
    sys.exit("\nCannot resolve the host. Check your internet / DNS / VPN.")
sock = step("TCP connect", lambda: socket.create_connection((ip, port), timeout=15))
if not sock:
    sys.exit("\nCannot connect. A firewall, ISP or proxy may be blocking this site.")
if u.scheme == "https":
    ctxt = ssl.create_default_context()
    s2 = step("TLS handshake", lambda: ctxt.wrap_socket(sock, server_hostname=host))
    if not s2:
        sys.exit("\nTLS failed (clock wrong? antivirus HTTPS scanning?).")
    sock = s2


def request(path, extra=""):
    q = "GET %s HTTP/1.1\r\nHost: %s\r\nUser-Agent: Mozilla/5.0 (check_api)\r\nAccept: application/json\r\nx-api-key: %s\r\n%sConnection: close\r\n\r\n" % (path, host, KEY, extra)
    sock.settimeout(40)
    sock.sendall(q.encode())
    t = time.time()
    first = sock.recv(4096)
    ttfb = time.time() - t
    data = first
    try:
        while len(data) < 20000:
            c = sock.recv(8192)
            if not c:
                break
            data += c
    except socket.timeout:
        pass
    return ttfb, data.decode("utf-8", "replace")


def run(label, path):
    global sock
    sock2 = socket.create_connection((ip, port), timeout=15)
    sock = ssl.create_default_context().wrap_socket(sock2, server_hostname=host) if u.scheme == "https" else sock2
    t = time.time()
    try:
        ttfb, txt = request(path)
    except Exception as e:
        print("  FAIL %-22s %.2fs  %s: %s" % (label, time.time() - t, type(e).__name__, e))
        return
    head, _, body = txt.partition("\r\n\r\n")
    status = head.split("\r\n")[0]
    cors = re.search(r"(?im)^access-control-allow-origin:\s*(.*)$", head)
    print("  %s %-22s first byte after %.2fs, total %.2fs" % ("OK  " if " 200 " in status else "WARN", label, ttfb, time.time() - t))
    print("       %s | CORS allow-origin: %s | %d bytes read" % (status, cors.group(1).strip() if cors else "(none)", len(body)))
    print("       body: %s" % body[:220].replace("\n", " "))


base_path = u.path
print("\nRequests (what the app sends):")
run("public, limit 12", base_path + "?scope=public&limit=12")
run("own videos, limit 12", base_path + "?limit=12")
print("""
How to read this:
  - first byte > 15s ......... the API itself is slow (cold start or heavy query). Try again; the app keeps the last list.
  - FAIL at DNS/TCP/TLS ...... your network blocks or cannot reach the host (try another network / VPN).
  - HTTP 401/403 ............. wrong or expired API key.
  - CORS allow-origin (none) . the browser cannot call it directly: run server.py (start.bat) instead.""")
