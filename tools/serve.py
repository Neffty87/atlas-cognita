"""Local server for the geography trainer.

Serves the game's files (never cached, so an edited file always shows up on
reload) and keeps the click log:

  POST /api/log   body: a JSON array of events; each is appended to
                  log/clicks.jsonl as one line. Replies {"written": n}.
  GET  /api/log   the whole log file (one JSON object per line).
  GET  /api/ping  {"ok": true}, so play.bat can tell if it's already running.

Listens on 127.0.0.1 only, so nothing outside this PC can reach it.

Usage: python tools/serve.py [port]   (default port 5180, or PORT)
Testing: set GEO_TRAINER_LOG to a scratch file and use another port.
"""

import http.server
import json
import os
import sys
import threading

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
# GEO_TRAINER_LOG points the log somewhere else, so testing never touches Tyler's.
LOG_PATH = os.environ.get("GEO_TRAINER_LOG") or os.path.join(ROOT, "log", "clicks.jsonl")
MAX_BODY = 1_000_000
_write_lock = threading.Lock()


def append_events(events):
    """Append events to the log, one compact JSON line each, in one write."""
    lines = "".join(json.dumps(e, ensure_ascii=False, separators=(",", ":")) + "\n" for e in events)
    os.makedirs(os.path.dirname(LOG_PATH), exist_ok=True)
    with _write_lock:
        with open(LOG_PATH, "a", encoding="utf-8", newline="\n") as f:
            f.write(lines)
            f.flush()
            os.fsync(f.fileno())
    return len(events)


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def send_json(self, status, obj):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/api/ping":
            return self.send_json(200, {"ok": True})
        if path == "/api/log":
            data = b""
            if os.path.exists(LOG_PATH):
                with open(LOG_PATH, "rb") as f:
                    data = f.read()
            self.send_response(200)
            self.send_header("Content-Type", "application/x-ndjson; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        if path.startswith("/log/") or path.startswith("/.cache/") or path.startswith("/.git"):
            return self.send_error(404)
        return super().do_GET()

    def do_POST(self):
        if self.path.split("?")[0] != "/api/log":
            return self.send_error(404)
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0 or length > MAX_BODY:
            return self.send_json(400, {"error": "empty or too large"})
        try:
            events = json.loads(self.rfile.read(length).decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            return self.send_json(400, {"error": "not JSON"})
        if not isinstance(events, list) or not all(isinstance(e, dict) for e in events):
            return self.send_json(400, {"error": "expected a list of objects"})
        return self.send_json(200, {"written": append_events(events)})

    def log_request(self, code="-", size="-"):
        # Keep the console quiet except for errors and log writes.
        if self.command == "POST" or str(code)[:1] in "45":
            super().log_request(code, size)


if __name__ == "__main__":
    args = sys.argv[1:]
    # --log PATH (relative to the project) is the same as GEO_TRAINER_LOG; the
    # Claude preview config uses it so its server never holds Tyler's log.
    if "--log" in args:
        i = args.index("--log")
        LOG_PATH = os.path.join(ROOT, args[i + 1])
        del args[i:i + 2]
    # The preview pane may pick another port (in PORT) when the asked one is taken.
    port = int(args[0]) if args else int(os.environ.get("PORT", 5180))
    with http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler) as server:
        print(f"Geography trainer at http://127.0.0.1:{port}/  (close this window to stop)")
        server.serve_forever()
