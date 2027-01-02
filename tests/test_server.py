"""Server tests: upload through the videos API (prepare -> PUT -> complete), relay fallback, SSRF guard, limits,
and the optional AI/web search connector.   Run:  python -m unittest discover -s tests -p "test_*.py"   (no packages needed)"""
import http.client, http.server, json, os, shutil, urllib.parse, socket, subprocess, sys, tempfile, threading, time, unittest, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
KEY = "TEST-KEY-123"


def free_port():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    p = s.getsockname()[1]
    s.close()
    return p


class MockApi(http.server.BaseHTTPRequestHandler):
    """Behaves like the videos API: GET videos, POST files, PUT storage, POST complete, plus an AI search endpoint."""
    seen = []          # (method, path, lower-cased headers, body)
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
        if self.path.startswith("/files/a.mp4"):
            data = b"VIDEO-BYTES" * 1000
            self.send_response(200)
            self.send_header("Content-Type", "video/mp4")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            return self.wfile.write(data)
        if self.headers.get("x-api-key") != KEY:
            return self._send(401, {"error": "bad key"})
        if self.path.startswith("/ai/search"):
            return self._send(200, {"answer": "Here is what I found", "results": [
                {"id": 7, "title": "Football highlights", "stream_url": "https://cdn/x.mp4", "thumbnail_url": "https://cdn/x.jpg"},
                {"title": "Match report", "url": "https://news.example.com/a", "snippet": "A long report", "source": "News Example"},
                {"title": "evil", "url": "javascript:alert(1)"}, {"title": "no url"}]})
        vids = [{"id": "l1", "name": "Football_Edits_Tutorial(0).mp4", "stream_url": "https://cdn/l1.mp4", "thumbnail_url": "", "size_bytes": 1},
                {"id": "s1", "name": "FM-S__comedy__Alice__prank time.mp4", "stream_url": "https://cdn/s1.mp4", "thumbnail_url": "", "size_bytes": 1},
                {"id": "x1", "name": "<b>\"Hi\"</b>.mp4", "stream_url": "https://cdn/x1.mp4", "thumbnail_url": "https://cdn/t.jpg?a=1&b=2", "size_bytes": 1},
                {"id": "f1", "name": "Local.mp4", "stream_url": "http://127.0.0.1:%d/files/a.mp4" % MockApi.port, "thumbnail_url": "", "size_bytes": 1}]
        self._send(200, {"videos": vids})

    def do_POST(self):
        body = self._body()
        MockApi.seen.append(("POST", self.path, self._h(), body))
        if self.headers.get("x-api-key") != KEY:
            return self._send(401, {"error": "bad key"})
        if self.path == "/ai/post-search":
            d = json.loads(body)
            return self._send(200, {"data": [{"name": "Echo: " + d["query"] + " x" + str(d["limit"]), "link": "https://web.example.com/p"}]})
        if self.path == "/ai/p/script":
            return self._send(200, {"result": {"script": "Scene 1: Hello"}})
        if self.path == "/ai/p/image":
            return self._send(200, {"data": {"image_url": "http://127.0.0.1:%d/files/a.mp4" % MockApi.port}})
        if self.path == "/ai/p/video":
            return self._send(200, {"status": "processing", "job_id": "x"})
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


class Base(unittest.TestCase):
    @classmethod
    def extra_env(cls):
        return {}

    @classmethod
    def setUpClass(cls):
        MockApi.port = free_port()
        cls.api = http.server.ThreadingHTTPServer(("127.0.0.1", MockApi.port), MockApi)
        threading.Thread(target=cls.api.serve_forever, daemon=True).start()
        cls.data = tempfile.mkdtemp()
        cls.port = free_port()
        env = {**os.environ, "PORT": str(cls.port), "FLOW_API_KEY": KEY, "FLOW_API_BASE": "http://127.0.0.1:%d/api/public/v1/videos" % MockApi.port,
               "ALLOW_HTTP_DL": "1", "UPLOAD_MAX_MB": "1", "RATE_UPLOAD": "30", "DATA_DIR": cls.data, "TURN_URLS": "turn:t.example.com:3478", "TURN_USERNAME": "u1", "TURN_CREDENTIAL": "c1"}
        env.update(cls.extra_env())
        env.pop("TURN_SECRET", None)
        cls.env = env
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
        cls.proc.wait(5)
        shutil.rmtree(cls.data, True)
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


class T(Base):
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
        self.assertEqual(len(j["videos"]), 4)
        st, j, _ = self.call("GET", "/live/ice")
        turn = [s for s in j["iceServers"] if "username" in s][0]
        self.assertEqual((turn["username"], turn["credential"]), ("u1", "c1"))      # hosted TURN provider credentials
        st, _, raw = self.call("GET", "/config.js")
        self.assertNotIn(KEY.encode(), raw)
        self.assertIn(b"proxyOnly", raw)

    def test_8_search_is_off_until_configured(self):
        st, j, _ = self.call("GET", "/api/search?q=football")
        self.assertEqual((st, j["configured"], j["results"]), (200, False, []))
        self.assertNotIn(b"aiSearch", self.call("GET", "/config.js")[2])

    def test_8a_weak_network_chunked_upload_resumes(self):
        _, pr, _ = self.prepare()
        tok = pr["relay_url"].split("/")[-1]
        data = os.urandom(250000)
        self.assertEqual(self.call("GET", "/api/upload/status/" + tok)[1]["received"], 0)
        self.assertEqual(self.call("POST", "/api/upload/chunk/%s?offset=0" % tok, raw=data[:100000])[1]["received"], 100000)
        st, j, _ = self.call("POST", "/api/upload/chunk/%s?offset=0" % tok, raw=data[:100000])       # a retry after a timeout
        self.assertEqual((st, j["received"]), (409, 100000))                                          # server says where it is
        self.assertEqual(self.call("GET", "/api/upload/status/" + tok)[1]["received"], 100000)       # ...and a new session can resume
        self.assertEqual(self.call("POST", "/api/upload/chunk/%s?offset=100000" % tok, raw=data[100000:])[1]["received"], 250000)
        st, j, _ = self.call("POST", "/api/upload/finish/" + tok)
        self.assertEqual((st, j["size"]), (200, 250000))
        puts = [s for s in MockApi.seen if s[0] == "PUT" and s[1] == "/store/abc"]
        self.assertEqual(puts[-1][3], data)                                                           # storage got every byte, in order
        self.assertEqual(puts[-1][2].get("x-store"), "1")
        self.assertEqual(self.call("GET", "/api/upload/status/" + tok)[0], 404)                       # finished: token is gone

    def test_8b_chunk_limits_and_unknown_tokens(self):
        self.assertEqual(self.call("POST", "/api/upload/chunk/doesnotexist1234?offset=0", raw=b"x")[0], 404)
        self.assertEqual(self.call("POST", "/api/upload/finish/doesnotexist1234")[0], 404)
        _, pr, _ = self.prepare()
        tok = pr["relay_url"].split("/")[-1]
        self.assertEqual(self.call("POST", "/api/upload/finish/" + tok)[0], 400)                      # nothing received yet
        self.call("POST", "/api/upload/chunk/%s?offset=0" % tok, raw=b"x" * 700000)
        self.assertEqual(self.call("POST", "/api/upload/chunk/%s?offset=700000" % tok, raw=b"x" * 700000)[0], 413)   # UPLOAD_MAX_MB=1

    def test_8c_view_counter_counts_once_per_viewer_and_validates(self):
        st, j, _ = self.call("POST", "/api/view", {"key": "vid-77"})
        self.assertEqual((st, j["counted"], j["views"]), (200, True, 1))
        self.assertEqual(self.call("POST", "/api/view", {"key": "vid-77"})[1]["counted"], False)      # same viewer again: not counted
        self.assertEqual(self.call("POST", "/api/view", {"key": "bad key!"})[0], 400)
        self.call("POST", "/api/view", {"key": "other"})
        self.assertEqual(self.call("GET", "/api/views?keys=vid-77,other,missing")[1]["views"], {"vid-77": 1, "other": 1})

    def test_8d_counts_survive_a_restart(self):
        self.call("POST", "/api/view", {"key": "keep-me"})
        self.proc.terminate()
        self.proc.wait(5)
        self.assertTrue(os.path.exists(os.path.join(self.data, "views.json")))
        type(self).proc = subprocess.Popen([sys.executable, os.path.join(ROOT, "server.py")], cwd=ROOT, env=self.env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(50):
            try:
                urllib.request.urlopen("http://127.0.0.1:%d/healthz" % self.port, timeout=1)
                break
            except Exception:
                time.sleep(0.1)
        self.assertEqual(self.call("GET", "/api/views?keys=keep-me")[1]["views"], {"keep-me": 1})

    def test_8e_download_fallback_only_from_hosts_the_api_handed_out(self):
        u = "http://127.0.0.1:%d/files/a.mp4" % MockApi.port
        self.assertEqual(self.call("GET", "/api/dl?u=" + urllib.parse.quote(u))[0], 400)           # nothing listed yet: refused
        self.call("GET", "/api/videos?scope=public&limit=5")                                        # the listing teaches the server this host
        st, _, raw = self.call("GET", "/api/dl?u=" + urllib.parse.quote(u))
        self.assertEqual((st, raw), (200, b"VIDEO-BYTES" * 1000))
        for evil in ["http://127.0.0.1:1/x", "https://evil.example.com/a.mp4", "file:///etc/passwd", ""]:
            self.assertEqual(self.call("GET", "/api/dl?u=" + urllib.parse.quote(evil))[0], 400, evil)

    def test_8f_status_page_explains_the_state_and_hides_the_key(self):
        st, j, raw = self.call("GET", "/api/status")
        self.assertEqual((st, j["key_set"], j["videos"], j["returned"]), (200, True, "OK", 4))
        self.assertNotIn(KEY.encode(), raw)

    def raw(self, path, headers=None):
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=15)
        c.request("GET", path, headers=headers or {})
        r = c.getresponse()
        return r.status, {k.lower(): v for k, v in r.getheaders()}, r.read()

    def test_8g_app_opens_fast_gzip_etag_and_only_public_files(self):
        import gzip
        st, h, body = self.raw("/", {"Accept-Encoding": "gzip"})
        self.assertEqual((st, h.get("content-encoding")), (200, "gzip"))
        page = open(os.path.join(ROOT, "index.html"), "rb").read()
        self.assertEqual(gzip.decompress(body), page)
        self.assertLess(len(body), len(page) / 2)                                    # much smaller on a weak network
        st, _, _ = self.raw("/", {"If-None-Match": h["etag"]})
        self.assertEqual(st, 304)                                                     # unchanged: nothing is downloaded again
        self.assertEqual(self.raw("/sw.js")[0], 200)
        self.assertIn(b"pub-4250951725384981", self.raw("/app-ads.txt")[2])
        self.assertEqual(self.raw("/config.js")[0], 200)
        for hidden in ["/server.py", "/README.md", "/.env", "/data/views.json", "/tests/harness.js", "/firebase/firestore.rules", "/apk/config.apk.js", "/RAILWAY.md"]:
            self.assertEqual(self.raw(hidden)[0], 404, hidden)

    def test_8h_share_page_has_a_preview_for_that_video(self):
        self.call("GET", "/api/videos?scope=public&limit=5")                         # the listing teaches the server the titles
        st, h, body = self.raw("/v/l1")
        page = body.decode()
        self.assertEqual(st, 200)
        self.assertIn('property="og:title" content="Football Edits Tutorial"', page)
        self.assertIn("<title>Football Edits Tutorial · ZyvoPlay</title>", page)
        self.assertIn('id="feed"', page.replace("'", '"'))                           # it is still the whole app
        page = self.raw("/v/x1")[2].decode()
        self.assertIn("&lt;b&gt;&quot;Hi&quot;&lt;/b&gt;", page)                       # titles are escaped, no injection
        self.assertIn('og:image" content="https://cdn/t.jpg?a=1&amp;b=2"', page)
        self.assertIn('content="Watch on ZyvoPlay"', self.raw("/v/unknown-id")[2].decode())   # unknown ids still open the app
        self.assertEqual(self.raw("/v/bad%20key")[0], 404)

    def test_9_upload_rate_limit(self):
        codes = [self.prepare()[0] for _ in range(40)]
        self.assertIn(429, codes)


class TAI(Base):
    """Same server, with the AI search endpoint configured (GET style)."""
    @classmethod
    def extra_env(cls):
        return {"FLOW_AI_SEARCH_URL": "http://127.0.0.1:%d/ai/search" % MockApi.port, "RATE_SEARCH": "5"}

    def test_a_search_returns_videos_and_web_results_safely(self):
        st, j, raw = self.call("GET", "/api/search?q=football%20today&limit=10")
        self.assertEqual(st, 200)
        self.assertEqual([r["type"] for r in j["results"]], ["video", "web"])        # javascript: and URL-less items are dropped
        self.assertEqual(j["results"][0]["url"], "https://cdn/x.mp4")
        self.assertEqual(j["results"][1]["source"], "News Example")
        self.assertEqual(j["answer"], "Here is what I found")
        seen = [s for s in MockApi.seen if s[1].startswith("/ai/search")][-1]
        self.assertEqual(seen[2].get("x-api-key"), KEY)                              # key added by the server
        self.assertIn("q=football+today", seen[1])
        self.assertNotIn(KEY.encode(), raw)

    def test_b_config_tells_the_app_that_ai_search_exists(self):
        self.assertIn(b"aiSearch", self.call("GET", "/config.js")[2])

    def test_c_bad_input(self):
        self.assertEqual(self.call("GET", "/api/search?q=")[0], 400)

    def test_d_rate_limit(self):
        codes = [self.call("GET", "/api/search?q=n%d" % i)[0] for i in range(12)]
        self.assertIn(429, codes)


class TPostAI(Base):
    """POST style with a body template and a different response shape."""
    @classmethod
    def extra_env(cls):
        return {"FLOW_AI_SEARCH_URL": "http://127.0.0.1:%d/ai/post-search" % MockApi.port, "FLOW_AI_SEARCH_METHOD": "POST", "FLOW_AI_SEARCH_BODY": '{"query": "{q}", "limit": {limit}}'}

    def test_a_post_template_and_other_response_shape(self):
        st, j, _ = self.call("GET", "/api/search?q=say%20%22hi%22&limit=3")
        self.assertEqual(st, 200)
        self.assertEqual(j["results"][0]["title"], 'Echo: say "hi" x3')             # quotes in the query survive the JSON template
        self.assertEqual(j["results"][0]["type"], "web")


class TNoKey(Base):
    @classmethod
    def extra_env(cls):
        return {"FLOW_API_KEY": ""}

    def test_status_says_the_key_is_missing(self):
        j = self.call("GET", "/api/status")[1]
        self.assertEqual((j["key_set"], j["videos"]), (False, "FAIL"))
        self.assertIn("FLOW_API_KEY", j["hint"])
        self.assertEqual(self.call("GET", "/api/videos?limit=1")[0], 500)


class TBadKey(Base):
    @classmethod
    def extra_env(cls):
        return {"FLOW_API_KEY": "WRONG-KEY"}

    def test_status_says_the_key_is_refused(self):
        j = self.call("GET", "/api/status")[1]
        self.assertEqual((j["videos"], j["http"]), ("FAIL", 401))
        self.assertIn("refused the key", j["hint"])
        self.assertNotIn("WRONG-KEY", json.dumps(j))


class TGz(Base):
    @classmethod
    def extra_env(cls):
        return {"GZIP_MIN": "1"}

    def test_json_answers_are_compressed_for_browsers_that_accept_it(self):
        import gzip
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=15)
        c.request("GET", "/api/status", headers={"Accept-Encoding": "gzip"})
        r = c.getresponse()
        data = r.read()
        self.assertEqual(r.getheader("Content-Encoding"), "gzip")
        self.assertEqual(json.loads(gzip.decompress(data))["server"], "ok")
        self.assertEqual(self.call("GET", "/api/status")[1]["server"], "ok")           # clients that do not ask still get plain JSON


class TAIS(Base):
    """AI Studio connector: two tools connected (script, image), one broken (video), the rest not connected."""
    @classmethod
    def extra_env(cls):
        p = "http://127.0.0.1:%d/ai/p/" % MockApi.port
        return {"FLOW_AI_SCRIPT_URL": p + "script", "FLOW_AI_IMAGE_URL": p + "image", "FLOW_AI_VIDEO_URL": p + "video", "FLOW_AI_COST_SCRIPT": "2", "AI_DAILY_MAX": "8", "RATE_AI": "50", "ALLOW_HTTP_DL": "1"}

    def test_a_config_shows_what_is_connected_and_the_cost(self):
        j = self.call("GET", "/api/ai/config")[1]["tools"]
        self.assertEqual((j["script"]["connected"], j["script"]["cost"]), (True, 2))       # cost can be set with FLOW_AI_COST_SCRIPT
        self.assertEqual((j["image"]["connected"], j["image"]["cost"]), (True, 3))
        self.assertEqual((j["music"]["connected"], j["video"]["cost"]), (False, 20))

    def test_b_text_result_and_key_is_sent_by_the_server(self):
        st, j, raw = self.call("POST", "/api/ai/script", {"prompt": "a football ad"})
        self.assertEqual((st, j["ok"], j["text"], j["cost"]), (200, True, "Scene 1: Hello", 2))
        sent = [s for s in MockApi.seen if s[1] == "/ai/p/script"][-1]
        self.assertEqual(sent[2].get("x-api-key"), KEY)
        self.assertEqual(json.loads(sent[3]), {"tool": "script", "prompt": "a football ad"})
        self.assertNotIn(KEY.encode(), raw)

    def test_c_file_result_can_then_be_downloaded_through_the_server(self):
        st, j, _ = self.call("POST", "/api/ai/image", {"prompt": "a mountain"})
        self.assertEqual((st, j["ok"]), (200, True))
        st, _, data = self.call("GET", "/api/dl?u=" + urllib.parse.quote(j["url"]))
        self.assertEqual((st, data), (200, b"VIDEO-BYTES" * 1000))

    def test_d_provider_without_a_result_is_a_clear_error(self):
        st, j, _ = self.call("POST", "/api/ai/video", {"prompt": "x"})
        self.assertEqual((st, j["ok"]), (502, False))
        self.assertIn("no result", j["error"])

    def test_e_not_connected_unknown_and_bad_input(self):
        st, j, _ = self.call("POST", "/api/ai/music", {"prompt": "x"})
        self.assertEqual((st, j["code"]), (501, "not_connected"))
        self.assertEqual(self.call("POST", "/api/ai/nothing", {"prompt": "x"})[0], 404)
        self.assertEqual(self.call("POST", "/api/ai/script", {"prompt": "x", "video_url": "javascript:alert(1)"})[0], 400)

    def test_z_daily_limit_protects_the_provider_bill(self):
        codes = [self.call("POST", "/api/ai/script", {"prompt": "x%d" % i})[0] for i in range(12)]
        self.assertEqual(codes.count(200) + codes.count(429), 12)
        self.assertIn(429, codes)


if __name__ == "__main__":
    unittest.main()
