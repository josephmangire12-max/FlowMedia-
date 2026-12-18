#!/usr/bin/env python3
"""FlowMedia server (local or online).

  * serves the app
  * proxies the videos API (the API key stays on the server, never sent to browsers)
  * relays Live signalling + chat/hearts between devices (the video itself is peer-to-peer WebRTC)
  * hands out short-lived TURN credentials at /live/ice so Live works across different networks

Run locally:  python3 server.py          Open: http://localhost:8000
Online:       see deploy/DEPLOY.md (Docker + Caddy HTTPS + coturn)

Environment variables (all optional):
  PORT, FLOW_API_KEY, FLOW_API_BASE   (can also be written in a .env file next to server.py)
  TURN_URLS     comma list, e.g. turn:flow.example.com:3478?transport=udp,turn:flow.example.com:3478?transport=tcp
  TURN_SECRET   same value as coturn's static-auth-secret
  ALLOW_ORIGIN  CORS origin for the APK/web clients (default *)
  TRUST_PROXY=1 read the visitor IP from X-Forwarded-For (use behind Caddy/nginx)
  RATE_API, RATE_SEND   requests per minute per IP (default 60 / 900)
  FLOW_AI_SEARCH_URL (+ _METHOD GET|POST, _PARAM, _BODY, RATE_SEARCH)  AI / web search endpoint of the Hifadhi API
  UPLOAD_MAX_MB (default 500), RATE_UPLOAD (uploads per hour per IP, default 20), FLOW_API_ROOT
  TURN_USERNAME / TURN_CREDENTIAL   static credentials from a hosted TURN provider (instead of TURN_SECRET)
"""
import base64, hashlib, hmac, http.client, http.server, json, os, re, secrets, socket, socketserver, sys, threading, time
import urllib.error, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.abspath(__file__))
UA = "Mozilla/5.0 (FlowMedia proxy)"


def load_env():
    """Reads KEY=VALUE lines from .env (never commit that file)."""
    try:
        for line in open(os.path.join(ROOT, ".env"), encoding="utf-8"):
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.split(" #")[0].strip().strip('"').strip("'"))
    except OSError:
        pass


load_env()
PORT = int(os.environ.get("PORT", "8000"))
ALLOW = os.environ.get("ALLOW_ORIGIN", "*")
TRUST_PROXY = os.environ.get("TRUST_PROXY", "1" if (os.environ.get("RAILWAY_ENVIRONMENT") or os.environ.get("RAILWAY_PROJECT_ID")) else "") == "1"   # Railway sits behind a proxy
RATE_API = int(os.environ.get("RATE_API", "60"))
RATE_SEND = int(os.environ.get("RATE_SEND", "900"))


def read_cfg():
    try:
        txt = open(os.path.join(ROOT, "config.js"), encoding="utf-8").read()
    except OSError:
        return "", ""
    base = re.search(r'apiBase\s*:\s*"([^"]*)"', txt)
    key = re.search(r'apiKey\s*:\s*"(hf_[^"]*)"', txt)  # only the videos-API key (the Firebase web key is public and untouched)
    return (base.group(1) if base else ""), (key.group(1) if key else "")


API_BASE, API_KEY = read_cfg()
API_BASE = os.environ.get("FLOW_API_BASE", API_BASE)
API_KEY = os.environ.get("FLOW_API_KEY", API_KEY)
_u = urllib.parse.urlsplit(API_BASE)
API_ROOT = os.environ.get("FLOW_API_ROOT") or ((_u.scheme + "://" + _u.netloc) if _u.netloc else "")
UPLOAD_MAX = int(float(os.environ.get("UPLOAD_MAX_MB", "500")) * 1048576)   # biggest video accepted
RATE_UPLOAD = int(os.environ.get("RATE_UPLOAD", "20"))                       # uploads per hour per visitor IP
# AI / web search (optional). The Hifadhi document I was given does not describe this endpoint, so it is configurable:
AI_URL = os.environ.get("FLOW_AI_SEARCH_URL", "")
AI_METHOD = os.environ.get("FLOW_AI_SEARCH_METHOD", "GET").upper()
AI_PARAM = os.environ.get("FLOW_AI_SEARCH_PARAM", "q")
AI_BODY = os.environ.get("FLOW_AI_SEARCH_BODY", '{"query": "{q}", "limit": {limit}}')
RATE_SEARCH = int(os.environ.get("RATE_SEARCH", "30"))
SEARCH_CACHE = {}
UPLOADS = {}  # relay token -> {url, headers, mime, exp}   (only URLs that the API itself handed out)
CACHE = {}  # query -> (timestamp, body)
HITS = {}  # (ip, bucket) -> [timestamps]

# ---- Live relay (in memory; restart = rooms disappear, which is fine for live streams)
COND = threading.Condition()
MSGS, ROOMS, SEQ = [], {}, 0


def live_push(msg):
    global SEQ
    with COND:
        SEQ += 1
        msg["seq"] = SEQ
        MSGS.append(msg)
        del MSGS[:-800]
        if msg.get("t") == "room":
            ROOMS[msg["room"]] = dict(msg, seen=time.time())
        elif msg.get("t") == "end":
            ROOMS.pop(msg.get("room"), None)
        COND.notify_all()


def limited(ip, bucket, limit, per=60):
    now = time.time()
    if len(HITS) > 5000:
        HITS.clear()
    h = [t for t in HITS.get((ip, bucket), []) if now - t < per]
    h.append(now)
    HITS[(ip, bucket)] = h
    return len(h) > limit


def read_json(h, limit=65536):
    n = int(h.headers.get("Content-Length") or 0)
    if n > limit:
        raise ValueError("request too large")
    return json.loads(h.rfile.read(n) or b"{}")


def api_post(url, payload):
    """POST to the videos API with the secret key. payload=None -> empty body. Returns (status, dict)."""
    data = None if payload is None else json.dumps(payload).encode()
    hdr = {"x-api-key": API_KEY, "Accept": "application/json", "User-Agent": UA, "Content-Length": str(len(data or b""))}
    if data is not None:
        hdr["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data if data is not None else b"", method="POST", headers=hdr)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            raw = r.read()
            return r.status, (json.loads(raw) if raw else {})
    except urllib.error.HTTPError as e:
        raw = e.read()
        try:
            return e.code, json.loads(raw)
        except Exception:
            return e.code, {"error": raw[:200].decode("utf-8", "replace")}


def _first(d, *keys):
    for k in keys:
        v = d.get(k)
        if isinstance(v, str) and v.strip():
            return v.strip()
    return ""


def _http(u):
    return u if u.lower().startswith(("http://", "https://")) else ""


def normalize_search(d):
    """Turns whatever the AI endpoint returns into {results:[{type,title,url,thumbnail,snippet,source,id}], answer}."""
    items = d if isinstance(d, list) else next((d[k] for k in ("results", "videos", "items", "data", "hits", "matches") if isinstance(d.get(k), list)), [])
    out = []
    for it in items[:50]:
        if not isinstance(it, dict):
            continue
        stream = _http(_first(it, "stream_url", "video_url"))
        url = stream or _http(_first(it, "url", "link", "source_url", "page_url"))
        if not url:                      # drops javascript:, data:, empty ...
            continue
        out.append({"type": "video" if stream else "web", "title": (_first(it, "title", "name", "headline") or url)[:200], "url": url,
                    "thumbnail": _http(_first(it, "thumbnail_url", "thumbnail", "image", "image_url")), "snippet": _first(it, "snippet", "description", "summary", "text")[:300],
                    "source": _first(it, "source", "domain") or urllib.parse.urlsplit(url).netloc, "id": str(it.get("id", ""))})
    answer = _first(d, "answer", "summary", "response", "text") if isinstance(d, dict) else ""
    return {"configured": True, "results": out, "answer": answer[:1500]}


def ai_search(q, limit):
    hdr = {"x-api-key": API_KEY, "Accept": "application/json", "User-Agent": UA}
    if AI_METHOD == "POST":
        body = AI_BODY.replace("{q}", json.dumps(q)[1:-1]).replace("{limit}", str(limit)).encode()
        req = urllib.request.Request(AI_URL, data=body, method="POST", headers={**hdr, "Content-Type": "application/json"})
    else:
        req = urllib.request.Request(AI_URL + ("&" if "?" in AI_URL else "?") + urllib.parse.urlencode({AI_PARAM: q, "limit": limit}), headers=hdr)
    with urllib.request.urlopen(req, timeout=40) as r:
        return json.loads(r.read())


def ice_servers():
    servers = [{"urls": ["stun:stun.l.google.com:19302"]}]
    urls = [u.strip() for u in os.environ.get("TURN_URLS", "").split(",") if u.strip()]
    secret = os.environ.get("TURN_SECRET", "")
    if urls and secret:  # coturn "use-auth-secret": username = expiry:name, credential = base64(HMAC-SHA1)
        user = "%d:flow" % (int(time.time()) + 6 * 3600)
        cred = base64.b64encode(hmac.new(secret.encode(), user.encode(), hashlib.sha1).digest()).decode()
        servers.append({"urls": urls, "username": user, "credential": cred})
    elif urls and os.environ.get("TURN_USERNAME") and os.environ.get("TURN_CREDENTIAL"):   # hosted TURN provider (Railway has no UDP)
        servers.append({"urls": urls, "username": os.environ["TURN_USERNAME"], "credential": os.environ["TURN_CREDENTIAL"]})
    return servers


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def log_message(self, fmt, *args):
        sys.stderr.write("[%s] %s\n" % (time.strftime("%H:%M:%S"), fmt % args))

    def ip(self):
        if TRUST_PROXY:
            xf = self.headers.get("X-Forwarded-For", "")
            if xf:
                return xf.split(",")[0].strip()
        return self.client_address[0]

    def send_json(self, code, body, cache=""):
        if isinstance(body, (dict, list)):
            body = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", ALLOW)
        self.send_header("Cache-Control", "no-store")
        if cache:
            self.send_header("X-Cache", cache)
        self.end_headers()
        self.wfile.write(body)

    def end_headers(self):
        if not self.path.startswith(("/api/", "/live/")):
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", ALLOW)
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS")
        self.send_header("Access-Control-Max-Age", "600")
        self.end_headers()

    # ---- video upload through the videos API (the secret key never reaches the browser) ----
    def up_prepare(self):
        if not API_KEY:
            return self.send_json(500, {"error": "API key is not set on the server (FLOW_API_KEY)"})
        if limited(self.ip(), "upload", RATE_UPLOAD, 3600):
            return self.send_json(429, {"error": "Too many uploads from this connection. Try again later."})
        try:
            b = read_json(self)
            name = re.sub(r"[\x00-\x1f\x7f/\\]", " ", str(b.get("name", ""))).strip()[:255]
            size, mime = int(b.get("size_bytes", 0)), str(b.get("mime_type", ""))
            if not name or size <= 0 or not mime.startswith("video/"):
                raise ValueError("Only video files are accepted")
            if size > UPLOAD_MAX:
                raise ValueError("The video is too large (max %d MB)" % (UPLOAD_MAX // 1048576))
        except Exception as e:
            return self.send_json(400, {"error": str(e)})
        code, d = api_post(API_ROOT + "/api/public/v1/files", {"name": name, "size_bytes": size, "mime_type": mime})
        if code >= 300 or not isinstance(d, dict) or not d.get("upload_url"):
            sys.stderr.write("  upload prepare refused: HTTP %s %s\n" % (code, str(d)[:160]))
            msg = (d.get("error") or d.get("message")) if isinstance(d, dict) else None
            return self.send_json(code if 400 <= code < 600 else 502, {"error": msg or "The API refused the upload (HTTP %s)" % code})
        now = time.time()
        for k in [k for k, v in UPLOADS.items() if v["exp"] < now]:
            UPLOADS.pop(k, None)
        if len(UPLOADS) > 1000:
            UPLOADS.clear()
        token = secrets.token_urlsafe(16)
        UPLOADS[token] = {"url": d["upload_url"], "headers": d.get("upload_headers") or {}, "mime": d.get("mime_type") or mime, "exp": now + 3600}
        d["relay_url"] = "/api/upload/relay/" + token
        d.pop("upload_headers", None)   # not needed by browsers
        self.send_json(200, d)

    def up_complete(self):
        if not API_KEY:
            return self.send_json(500, {"error": "API key is not set on the server (FLOW_API_KEY)"})
        try:
            cu = str(read_json(self).get("complete_url", ""))
        except Exception as e:
            return self.send_json(400, {"error": str(e)})
        u, r = urllib.parse.urlsplit(cu), urllib.parse.urlsplit(API_ROOT)
        if (u.scheme, u.netloc) != (r.scheme, r.netloc):      # SSRF guard: only the videos API itself
            return self.send_json(400, {"error": "complete_url must belong to the videos API"})
        code, d = api_post(cu, None)
        if code >= 300:
            sys.stderr.write("  upload complete refused: HTTP %s %s\n" % (code, str(d)[:160]))
            msg = (d.get("error") or d.get("message")) if isinstance(d, dict) else None
            return self.send_json(code if 400 <= code < 600 else 502, {"error": msg or "The API could not finish the upload"})
        self.send_json(200, d)

    def do_PUT(self):
        m = re.match(r"^/api/upload/relay/([A-Za-z0-9_\-]{10,64})$", self.path.split("?")[0])
        up = UPLOADS.get(m.group(1)) if m else None
        if not up or up["exp"] < time.time():
            return self.send_json(404, {"error": "upload expired or unknown"})
        n = int(self.headers.get("Content-Length") or 0)
        if n <= 0 or n > UPLOAD_MAX:
            return self.send_json(413 if n > 0 else 400, {"error": "bad size"})
        u = urllib.parse.urlsplit(up["url"])
        C = http.client.HTTPSConnection if u.scheme == "https" else http.client.HTTPConnection
        hdr = dict(up["headers"])
        hdr.setdefault("Content-Type", up["mime"])
        hdr["Content-Length"] = str(n)

        def body():
            left = n
            while left > 0:
                chunk = self.rfile.read(min(65536, left))
                if not chunk:
                    break
                left -= len(chunk)
                yield chunk

        try:
            conn = C(u.netloc, timeout=900)
            conn.request("PUT", u.path + ("?" + u.query if u.query else ""), body=body(), headers=hdr)
            resp = conn.getresponse()
            resp.read()
            conn.close()
        except Exception as e:
            return self.send_json(502, {"error": "storage unreachable: %s" % e})
        if 200 <= resp.status < 300:
            UPLOADS.pop(m.group(1), None)
            return self.send_json(200, {"ok": True})
        self.send_json(502, {"error": "storage answered HTTP %d" % resp.status})

    def do_POST(self):
        p0 = self.path.split("?")[0]
        if p0 == "/api/upload/prepare":
            return self.up_prepare()
        if p0 == "/api/upload/complete":
            return self.up_complete()
        if p0 != "/live/send":
            return self.send_json(404, {"error": "not found"})
        if limited(self.ip(), "send", RATE_SEND):
            return self.send_json(429, {"error": "too many requests"})
        try:
            n = int(self.headers.get("Content-Length") or 0)
            if n > 65536:
                raise ValueError("too large")
            msg = json.loads(self.rfile.read(n) or b"{}")
            if not isinstance(msg, dict) or "t" not in msg:
                raise ValueError("bad message")
        except Exception as e:
            return self.send_json(400, {"error": str(e)})
        live_push(msg)
        self.send_json(200, {"ok": True})

    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        if u.path == "/healthz":
            return self.send_json(200, {"ok": True})
        if u.path == "/live/ice":
            return self.send_json(200, {"iceServers": ice_servers()})
        if u.path == "/live/rooms":
            return self.live_rooms()
        if u.path == "/live/poll":
            return self.live_poll(u.query)
        if u.path == "/api/search":
            return self.search(u.query)
        if u.path == "/api/videos":
            return self.api(u.query)
        if u.path == "/config.js":
            return self.config()
        return super().do_GET()

    def search(self, query):
        if not AI_URL:
            return self.send_json(200, {"configured": False, "results": []})
        if limited(self.ip(), "search", RATE_SEARCH):
            return self.send_json(429, {"error": "too many searches, wait a moment"})
        p = urllib.parse.parse_qs(query)
        q = (p.get("q", [""])[0] or "").strip()[:200]
        try:
            limit = max(1, min(50, int(p.get("limit", ["20"])[0])))
        except ValueError:
            limit = 20
        if not q:
            return self.send_json(400, {"error": "type something to search"})
        hit = SEARCH_CACHE.get((q.lower(), limit))
        if hit and time.time() - hit[0] < 60:
            return self.send_json(200, hit[1], "HIT")
        try:
            res = normalize_search(ai_search(q, limit))
        except urllib.error.HTTPError as e:
            return self.send_json(502, {"error": "AI search answered HTTP %d" % e.code})
        except Exception as e:
            sys.stderr.write("  AI search failed: %s\n" % e)
            return self.send_json(502, {"error": "AI search is not reachable right now"})
        if len(SEARCH_CACHE) > 300:
            SEARCH_CACHE.clear()
        SEARCH_CACHE[(q.lower(), limit)] = (time.time(), res)
        self.send_json(200, res, "MISS")

    def live_rooms(self):
        now = time.time()
        with COND:
            for k in [k for k, v in ROOMS.items() if now - v["seen"] > 15]:
                ROOMS.pop(k)
            rooms = [{"room": v["room"], "title": v.get("title", ""), "host": v.get("host", ""), "n": v.get("n", 0),
                      "from": v.get("from", ""), "gift": bool(v.get("gift", False)), "gn": v.get("gn", 0)} for v in ROOMS.values()]
            nxt = SEQ
        self.send_json(200, {"rooms": rooms, "next": nxt})

    def live_poll(self, query):
        try:
            since = int(urllib.parse.parse_qs(query).get("since", ["0"])[0] or 0)
        except ValueError:
            since = 0
        with COND:
            COND.wait_for(lambda: SEQ != since, timeout=20)
            msgs = [m for m in MSGS if m["seq"] > since]
            nxt = SEQ
        self.send_json(200, {"msgs": msgs, "next": nxt})

    def config(self):
        try:
            txt = open(os.path.join(ROOT, "config.js"), encoding="utf-8").read()
        except OSError:
            txt = "window.FLOW_CONFIG = {};"
        txt = re.sub(r'(apiKey\s*:\s*")hf_[^"]*(")', r"\1\2", txt)  # never send the videos-API key to the browser
        txt += "\nwindow.FLOW_CONFIG.proxyOnly = true;\n"
        if AI_URL:
            txt += "window.FLOW_CONFIG.aiSearch = true;\n"
        b = txt.encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/javascript; charset=utf-8")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def api(self, query):
        if not API_KEY:
            return self.send_json(500, {"error": "API key is not set on the server (FLOW_API_KEY)"})
        if limited(self.ip(), "api", RATE_API):
            return self.send_json(429, {"error": "too many requests"})
        hit = CACHE.get(query)
        if hit and time.time() - hit[0] < 60:
            return self.send_json(200, hit[1], "HIT")
        url = API_BASE + ("?" + query if query else "")
        t0 = time.time()
        try:
            req = urllib.request.Request(url, headers={"x-api-key": API_KEY, "Accept": "application/json", "User-Agent": UA})
            with urllib.request.urlopen(req, timeout=25) as r:
                body = r.read()
            json.loads(body)
            if len(CACHE) > 200:
                CACHE.clear()
            CACHE[query] = (time.time(), body)
            sys.stderr.write("  API ok in %.1fs (%d bytes)\n" % (time.time() - t0, len(body)))
            return self.send_json(200, body, "MISS")
        except urllib.error.HTTPError as e:
            detail = "API answered HTTP %d" % e.code
        except urllib.error.URLError as e:
            detail = "cannot reach API: %s" % e.reason
        except Exception as e:
            detail = "%s: %s" % (type(e).__name__, e)
        sys.stderr.write("  API FAILED after %.1fs - %s\n" % (time.time() - t0, detail))
        if hit:
            return self.send_json(200, hit[1], "STALE")
        return self.send_json(502, {"error": detail})


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


if __name__ == "__main__":
    try:
        _s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        _s.connect(("8.8.8.8", 80))
        lan = _s.getsockname()[0]
        _s.close()
    except Exception:
        lan = ""
    print("FlowMedia running at  http://localhost:%d" % PORT)
    if lan:
        print("Same Wi-Fi (watch live / use the app):  http://%s:%d" % (lan, PORT))
    print("API:", API_BASE or "(not set)", "| key:", "set" if API_KEY else "MISSING",
          "| TURN:", "on" if os.environ.get("TURN_URLS") and os.environ.get("TURN_SECRET") else "off (STUN only)")
    print("Press Ctrl+C to stop.\n")
    try:
        Server(("", PORT), Handler).serve_forever()
    except KeyboardInterrupt:
        print("\nBye")
