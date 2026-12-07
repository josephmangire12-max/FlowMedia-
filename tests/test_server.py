"""Server tests: upload through the videos API (prepare -> PUT -> complete), relay fallback, SSRF guard, limits.
Run:  python -m unittest discover -s tests -p "test_*.py"   (no packages needed)"""
import http.client, http.server, json, os, socket, subprocess, sys, threading, time, unittest, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
KEY = "TEST-KEY-123"


def free_port():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    p = s.getsockname()[1]
    s.close()
    return p


class MockApi(http.server.BaseHTTPRequestHandler):
    """Behaves like the videos API: GET videos, POST files, PUT storage, POST complete."""
    seen = []          # (method, path, headers, body)
    port = 0

    def log_message(self, *a):
        pass

    def _h(self):
        return {k.lower(): v for k, v in self.headers.items()}

    def _send(self, code, obj):
        b = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def _body(self):
        n = int(self.headers.get("Content-Length") or 0)
        return self.rfile.read(n) if n else b""

    def do_GET(self):
        MockApi.seen.append(("GET", self.path, self._h(), b""))
        if self.headers.get("x-api-key") != KEY:
            return self._send(401, {"error": "bad key"})
        vids = [{"id": "l1", "name": "Football_Edits_Tutorial(0).mp4", "stream_url": "https://cdn/l1.mp4", "thumbnail_url": "", "size_bytes": 1},
                {"id": "s1", "name": "FM-S__comedy__Alice__prank time.mp4", "stream_url": "https://cdn/s1.mp4", "thumbnail_url": "", "size_bytes": 1}]
        self._send(200, {"videos": vids})

    def do_POST(self):
        body = self._body()
        MockApi.seen.append(("POST", self.path, self._h(), body))
        if self.headers.get("x-api-key") != KEY:
            return self._send(401, {"error": "bad key"})
        if self.path == "/api/public/v1/files":
            d = json.loads(body)
            if "refuse" in d["name"]:
                return self._send(413, {"error": "file too large for this account"})
            return self._send(200, {"upload_url": "http://127.0.0.1:%d/store/abc" % MockApi.port, "mime_type": d["mime_type"],
                                    "upload_headers": {"x-store": "1"}, "complete_url": "http://127.0.0.1:%d/api/public/v1/files/abc/complete" % MockApi.port})
        if self.path == "/api/public/v1/files/abc/complete":
            return self._send(200, {"file": {"id": "abc", "name": "x.mp4", "stream_url": "https://cdn/abc.mp4", "thumbnail_url": "https://cdn/abc.jpg"}})
        self._send(404, {"error": "nope"})

    def do_PUT(self):
        body = self._body()
        MockApi.seen.append(("PUT", self.path, self._h(), body))
        self._send(200, {"ok": True})


class T(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        MockApi.port = free_port()
        cls.api = http.server.ThreadingHTTPServer(("127.0.0.1", MockApi.port), MockApi)
        threading.Thread(target=cls.api.serve_forever, daemon=True).start()
        cls.port = free_port()
        env = {**os.environ, "PORT": str(cls.port), "FLOW_API_KEY": KEY, "FLOW_API_BASE": "http://127.0.0.1:%d/api/public/v1/videos" % MockApi.port,
               "UPLOAD_MAX_MB": "1", "RATE_UPLOAD": "30", "TURN_URLS": "turn:t.example.com:3478", "TURN_USERNAME": "u1", "TURN_CREDENTIAL": "c1"}
        env.pop("TURN_SECRET", None)
        cls.proc = subprocess.Popen([sys.executable, os.path.join(ROOT, "server.py")], cwd=ROOT, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(50):
            try:
                urllib.request.urlopen("http://127.0.0.1:%d/healthz" % cls.port, timeout=1)
                break
            except Exception:
                time.sleep(0.1)

    @classmethod
    def tearDownClass(cls):
        cls.proc.terminate()
        cls.api.shutdown()

    def call(self, method, path, obj=None, raw=None, headers=None):
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=15)
        body = raw if raw is not None else (json.dumps(obj).encode() if obj is not None else None)
        h = {"Content-Type": "application/json"} if obj is not None else {}
        h.update(headers or {})
        c.request(method, path, body=body, headers=h)
        r = c.getresponse()
        data = r.read()
        try:
            j = json.loads(data)
        except Exception:
            j = None
        return r.status, j, data

    def prepare(self, name="FM-S__comedy__Alice__hi.mp4", size=1000, mime="video/mp4"):
        return self.call("POST", "/api/upload/prepare", {"name": name, "size_bytes": size, "mime_type": mime})

    def test_1_prepare_hides_the_key_and_adds_a_relay(self):
        st, j, raw = self.prepare()
        self.assertEqual(st, 200)
        self.assertTrue(j["upload_url"].endswith("/store/abc"))
        self.assertTrue(j["relay_url"].startswith("/api/upload/relay/"))
        self.assertNotIn("upload_headers", j)
        self.assertNotIn(KEY.encode(), raw)
        posts = [s for s in MockApi.seen if s[0] == "POST" and s[1] == "/api/public/v1/files"]
        self.assertEqual(posts[-1][2].get("x-api-key"), KEY)                       # the key was sent by the SERVER
        self.assertEqual(json.loads(posts[-1][3])["name"], "FM-S__comedy__Alice__hi.mp4")

    def test_2_rejects_bad_requests(self):
        self.assertEqual(self.prepare(mime="image/png")[0], 400)
        self.assertEqual(self.prepare(size=0)[0], 400)
        self.assertEqual(self.prepare(size=2 * 1048576)[0], 400)                   # UPLOAD_MAX_MB=1
        self.assertEqual(self.call("POST", "/api/upload/prepare", raw=b"not json", headers={"Content-Type": "application/json"})[0], 400)

    def test_3_api_refusal_is_passed_on_clearly(self):
        st, j, _ = self.prepare(name="refuse.mp4")
        self.assertEqual(st, 413)
        self.assertIn("too large", j["error"])

    def test_4_complete_with_key_and_ssrf_guard(self):
        _, pr, _ = self.prepare()
        st, j, _ = self.call("POST", "/api/upload/complete", {"complete_url": pr["complete_url"]})
        self.assertEqual(st, 200)
        self.assertEqual(j["file"]["id"], "abc")
        done = [s for s in MockApi.seen if s[1] == "/api/public/v1/files/abc/complete"]
        self.assertEqual(done[-1][2].get("x-api-key"), KEY)
        for evil in ["http://127.0.0.1:1/x", "https://evil.example.com/api/public/v1/files/abc/complete", "file:///etc/passwd", ""]:
            self.assertEqual(self.call("POST", "/api/upload/complete", {"complete_url": evil})[0], 400, evil)

    def test_5_relay_streams_the_file_to_storage(self):
        _, pr, _ = self.prepare()
        data = os.urandom(300000)
        st, j, _ = self.call("PUT", pr["relay_url"], raw=data, headers={"Content-Type": "video/mp4"})
        self.assertEqual(st, 200)
        puts = [s for s in MockApi.seen if s[0] == "PUT" and s[1] == "/store/abc"]
        self.assertEqual(puts[-1][3], data)                                          # byte-for-byte
        self.assertEqual(puts[-1][2].get("x-store"), "1")                            # headers given by the API are forwarded
        self.assertEqual(puts[-1][2].get("content-type"), "video/mp4")
        self.assertEqual(self.call("PUT", pr["relay_url"], raw=data)[0], 404)       # token is single use

    def test_6_relay_rejects_unknown_tokens_and_oversize(self):
        self.assertEqual(self.call("PUT", "/api/upload/relay/doesnotexist12345", raw=b"x")[0], 404)
        _, pr, _ = self.prepare()
        try:
            st = self.call("PUT", pr["relay_url"], raw=b"x" * (2 * 1048576))[0]
        except (BrokenPipeError, ConnectionResetError):   # the server refuses early and closes the connection
            st = 413
        self.assertEqual(st, 413)

    def test_7_listing_passthrough_ice_and_config_never_leak_the_key(self):
        st, j, _ = self.call("GET", "/api/videos?scope=public&limit=5")
        self.assertEqual(st, 200)
        self.assertEqual(len(j["videos"]), 2)
        st, j, _ = self.call("GET", "/live/ice")
        turn = [s for s in j["iceServers"] if "username" in s][0]
        self.assertEqual((turn["username"], turn["credential"]), ("u1", "c1"))      # hosted TURN provider credentials
        st, _, raw = self.call("GET", "/config.js")
        self.assertNotIn(KEY.encode(), raw)
        self.assertIn(b"proxyOnly", raw)

    def test_9_upload_rate_limit(self):
        codes = [self.prepare()[0] for _ in range(40)]
        self.assertIn(429, codes)


if __name__ == "__main__":
    unittest.main()
