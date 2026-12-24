"""Local server for Atlas Cognita, the geography trainer.

Serves the game's files (never cached, so an edited file always shows up on
reload) and keeps the click log. "/" is the home page (home.html); the
menu and the rounds are index.html.

  POST /api/log   body: a JSON array of events; each is appended to
                  log/clicks.jsonl as one line. Replies {"written": n}.
  GET  /api/log   the whole log file (one JSON object per line).
  GET  /api/ping  {"ok": true}, so play.bat can tell if it's already running.

Who may use it:
  - It listens on 127.0.0.1 only, so nothing outside this PC can reach it.
  - Requests must name this server as their Host (127.0.0.1 or localhost,
    this port), so a web page can't reach it through a DNS trick.
  - A POST from a browser must come from this server's own pages (its
    Origin), so another site open in the browser can't write to the log.
  - Only the game's own files are served (PUBLIC below): the log, .git,
    .cache, the docs and tools are not, however the path is spelled.
  - One server per port: a second one (another play.bat, a stray test
    server) fails to start instead of quietly sharing the port and the log.

Usage: python tools/serve.py [port] [--log PATH]
  port   default 5180, or PORT
  --log  the log file, relative to the project (or GEO_TRAINER_LOG, same
         rule); testing uses a scratch file so it never touches Tyler's.
"""

import http.server
import json
import os
import socket
import sys
import threading

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
MAX_BODY = 1_000_000
# The top-level files and folders the pages load; everything else is a 404.
PUBLIC = {"", "home.html", "index.html", "stats.html", "settings.html", "info.html", "src", "data", "vendor", "tests", "sketch", "style"}
_log_lock = threading.Lock()


def resolve_log(path):
    """A log path from the command line or GEO_TRAINER_LOG: relative to the project."""
    return os.path.join(ROOT, path)


LOG_PATH = resolve_log(os.environ.get("GEO_TRAINER_LOG") or os.path.join("log", "clicks.jsonl"))


def append_events(events):
    """Append events to the log, one compact JSON line each, in one write."""
    lines = "".join(json.dumps(e, ensure_ascii=False, separators=(",", ":")) + "\n" for e in events)
    os.makedirs(os.path.dirname(LOG_PATH), exist_ok=True)
    with _log_lock:
        with open(LOG_PATH, "a", encoding="utf-8", newline="\n") as f:
            f.write(lines)
            f.flush()
            os.fsync(f.fileno())
    return len(events)


def read_log():
    """The whole log as bytes (under the lock, so a write never shows half done)."""
    with _log_lock:
        if not os.path.exists(LOG_PATH):
            return b""
        with open(LOG_PATH, "rb") as f:
            return f.read()


def is_public(fs_path):
    """Whether a file path (already resolved from the URL) is one of the game's files."""
    rel = os.path.relpath(fs_path, ROOT)
    parts = [] if rel == os.curdir else rel.split(os.sep)
    if parts and parts[0] == os.pardir:
        return False
    # Exact names only: Windows would also open "LOG", "log." or "log::$DATA".
    if (parts[0] if parts else "") not in PUBLIC:
        return False
    return not any(p.startswith(".") or ":" in p for p in parts)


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

    def own_hosts(self):
        port = self.server.server_address[1]
        return {f"127.0.0.1:{port}", f"localhost:{port}"}

    def host_ok(self):
        return (self.headers.get("Host") or "").lower() in self.own_hosts()

    def origin_ok(self):
        # Browsers send Origin with every POST; tools like curl don't, and
        # anything on this PC could write the file directly anyway.
        origin = self.headers.get("Origin")
        return origin is None or origin.lower() in {"http://" + h for h in self.own_hosts()}

    def home_at_root(self):
        """The root is the home page (2026-11-26; it was the menu)."""
        path, sep, query = self.path.partition("?")
        if path == "/":
            self.path = "/home.html" + sep + query

    def do_GET(self):
        if not self.host_ok():
            return self.send_error(403, "unknown host")
        self.home_at_root()
        path = self.path.split("?")[0]
        if path == "/api/ping":
            return self.send_json(200, {"ok": True})
        if path == "/api/log":
            data = read_log()
            self.send_response(200)
            self.send_header("Content-Type", "application/x-ndjson; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        if not is_public(self.translate_path(self.path)):
            return self.send_error(404)
        return super().do_GET()

    def do_HEAD(self):
        if not self.host_ok():
            return self.send_error(403, "unknown host")
        self.home_at_root()
        if not is_public(self.translate_path(self.path)):
            return self.send_error(404)
        return super().do_HEAD()

    def read_body(self):
        """The request's body, read before any reply: a socket closed with
        unread data in it is reset on Windows, so the client would see the
        connection drop instead of the answer. None when the length is
        missing, not a number, or over MAX_BODY (then the connection closes)."""
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = -1
        if length <= 0 or length > MAX_BODY:
            self.close_connection = True
            return None
        return self.rfile.read(length)

    def do_POST(self):
        body = self.read_body()
        if not self.host_ok():
            return self.send_error(403, "unknown host")
        if not self.origin_ok():
            return self.send_json(403, {"error": "not from this server's pages"})
        if self.path.split("?")[0] != "/api/log":
            return self.send_error(404)
        if body is None:
            return self.send_json(400, {"error": "empty, too large, or no length"})
        try:
            events = json.loads(body.decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            return self.send_json(400, {"error": "not JSON"})
        if not isinstance(events, list) or not all(isinstance(e, dict) for e in events):
            return self.send_json(400, {"error": "expected a list of objects"})
        return self.send_json(200, {"written": append_events(events)})

    def log_request(self, code="-", size="-"):
        # Keep the console quiet except for errors and log writes.
        if self.command == "POST" or str(code)[:1] in "45":
            super().log_request(code, size)


class Server(http.server.ThreadingHTTPServer):
    # HTTPServer sets SO_REUSEADDR, and on Windows that lets a second server
    # bind a port that is already serving (2026-11-21: two on one port, both
    # running). Ask for the port to ourselves instead.
    allow_reuse_address = False
    # How many connections may wait to be picked up. Python's 5 is too few for
    # a page of modules with another in a frame beside it: Windows refuses the
    # rest, and a file goes missing (2026-12-23).
    request_queue_size = 128

    def server_bind(self):
        if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):  # Windows
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()


if __name__ == "__main__":
    args = sys.argv[1:]
    if "--log" in args:
        i = args.index("--log")
        LOG_PATH = resolve_log(args[i + 1])
        del args[i:i + 2]
    # The preview pane may pick another port (in PORT) when the asked one is taken.
    port = int(args[0]) if args else int(os.environ.get("PORT", 5180))
    with Server(("127.0.0.1", port), Handler) as server:
        print(f"Atlas Cognita at http://127.0.0.1:{port}/  (close this window to stop)")
        server.serve_forever()
