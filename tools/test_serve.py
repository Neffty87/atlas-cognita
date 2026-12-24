"""Checks for tools/serve.py: who may read and write the log, which files
are served. Starts the server on a free port with a scratch log (never
Tyler's). Run: python tools/test_serve.py
"""

import http.client
import json
import os
import sys
import tempfile
import threading
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import serve  # noqa: E402


class ServeTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        serve.LOG_PATH = os.path.join(cls.tmp.name, "log.jsonl")
        serve.Handler.log_message = lambda *a: None  # the 404s are expected; keep the output to the results
        cls.server = serve.Server(("127.0.0.1", 0), serve.Handler)
        cls.port = cls.server.server_address[1]
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.tmp.cleanup()

    def setUp(self):
        if os.path.exists(serve.LOG_PATH):
            os.remove(serve.LOG_PATH)

    def request(self, method, path, body=None, headers=None):
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        h = {"Host": f"127.0.0.1:{self.port}"}
        h.update(headers or {})
        conn.putrequest(method, path, skip_host=True, skip_accept_encoding=True)
        for k, v in h.items():
            conn.putheader(k, v)
        data = body.encode("utf-8") if isinstance(body, str) else body
        if data is not None and "Content-Length" not in h:
            conn.putheader("Content-Length", str(len(data)))
        conn.endheaders(data)
        res = conn.getresponse()
        out = res.status, res.read()
        conn.close()
        return out

    def post(self, events, **headers):
        return self.request("POST", "/api/log", json.dumps(events), {"Content-Type": "application/json", **headers})

    def log_lines(self):
        status, body = self.request("GET", "/api/log")
        self.assertEqual(status, 200)
        return [json.loads(l) for l in body.decode("utf-8").splitlines() if l.strip()]

    # ----- the log -----

    def test_own_page_writes_and_reads_back(self):
        status, body = self.post([{"n": 1}, {"n": 2}], Origin=f"http://127.0.0.1:{self.port}")
        self.assertEqual((status, json.loads(body)), (200, {"written": 2}))
        self.assertEqual(self.log_lines(), [{"n": 1}, {"n": 2}])

    def test_localhost_origin_is_the_same_server(self):
        status, _ = self.post([{"n": 1}], Host=f"localhost:{self.port}", Origin=f"http://localhost:{self.port}")
        self.assertEqual(status, 200)

    def test_no_origin_is_allowed(self):  # curl and other local tools
        self.assertEqual(self.post([{"n": 1}])[0], 200)

    def test_another_site_cannot_write(self):
        for origin in ["https://evil.example", "http://127.0.0.1:1", "null"]:
            status, _ = self.request("POST", "/api/log", '[{"evil":1}]', {"Content-Type": "text/plain", "Origin": origin})
            self.assertEqual(status, 403, origin)
        self.assertEqual(self.log_lines(), [])

    def test_unknown_host_is_refused(self):  # a DNS rebinding page
        for method, path in [("GET", "/api/log"), ("GET", "/index.html"), ("POST", "/api/log")]:
            status, _ = self.request(method, path, "[]" if method == "POST" else None, {"Host": f"evil.example:{self.port}"})
            self.assertEqual(status, 403, (method, path))

    def test_bad_bodies_are_refused(self):
        self.assertEqual(self.request("POST", "/api/log", "[1]", {"Content-Length": "abc"})[0], 400)
        self.assertEqual(self.request("POST", "/api/log", "", {})[0], 400)
        self.assertEqual(self.request("POST", "/api/log", "{not json")[0], 400)
        self.assertEqual(self.request("POST", "/api/log", "[1, 2]")[0], 400)
        self.assertEqual(self.log_lines(), [])

    # ----- the port -----

    def test_a_second_server_cannot_take_the_port(self):
        with self.assertRaises(OSError):
            serve.Server(("127.0.0.1", self.port), serve.Handler).server_close()

    def test_a_burst_of_requests_is_not_refused(self):  # a page of modules, and one in a frame
        go, got = threading.Event(), []

        def one():
            go.wait()
            try:
                got.append(self.request("GET", "/src/tokens.css")[0])
            except OSError as e:
                got.append(type(e).__name__)
        threads = [threading.Thread(target=one) for _ in range(60)]
        for t in threads:
            t.start()
        go.set()
        for t in threads:
            t.join()
        self.assertEqual(got, [200] * 60)

    # ----- files -----

    def test_game_files_are_served(self):
        for path in ["/", "/home.html", "/index.html", "/stats.html", "/settings.html", "/info.html", "/src/main.js", "/tests/", "/vendor/d3.min.js?x=1"]:
            self.assertEqual(self.request("GET", path)[0], 200, path)

    def test_the_root_is_the_home_page(self):
        for path in ["/", "/?x=1"]:
            status, body = self.request("GET", path)[:2]
            self.assertEqual(status, 200, path)
            self.assertIn(b"src/home.js", body, path)
        self.assertEqual(self.request("HEAD", "/")[0], 200)

    def test_private_files_are_not_served_however_spelled(self):
        for path in ["/log/clicks.jsonl", "/LOG/clicks.jsonl", "/%6cog/clicks.jsonl", "/src/../log/clicks.jsonl",
                     "/log./clicks.jsonl", "/log::$INDEX_ALLOCATION/clicks.jsonl", "/.git/HEAD", "/.Git/HEAD",
                     "/.cache/", "/%2ecache/", "/.claude/launch.json", "/tools/serve.py", "/AGENTS.md",
                     "/src/.hidden", "/../../etc/passwd"]:
            self.assertEqual(self.request("GET", path)[0], 404, path)
            self.assertEqual(self.request("HEAD", path)[0], 404, path)


if __name__ == "__main__":
    unittest.main(verbosity=1)
