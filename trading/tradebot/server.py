"""Read-only local dashboard server."""

from __future__ import annotations

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

PAGE = Path(__file__).with_name("dashboard.html")
MODES = ("live", "testnet", "paper", "demo", "backtest")


def make_server(runs: Path, host: str = "127.0.0.1", port: int = 8787) -> ThreadingHTTPServer:
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            url = urlsplit(self.path)
            if url.path == "/":
                return self._send(200, "text/html; charset=utf-8", PAGE.read_bytes())
            if url.path == "/api/state":
                files = {m: runs / m / "dashboard.json" for m in MODES}
                available = [m for m in MODES if files[m].exists()]
                wanted = parse_qs(url.query).get("mode", [""])[0]
                latest = max(available, key=lambda m: files[m].stat().st_mtime, default=None)
                mode = wanted if wanted in available else latest
                body = files[mode].read_text() if mode else "null"
                modes = ",".join(f'"{m}"' for m in available)
                return self._send(200, "application/json",
                                  f'{{"modes":[{modes}],"state":{body}}}'.encode())
            self._send(404, "text/plain", b"not found")

        def _send(self, status: int, kind: str, body: bytes) -> None:
            self.send_response(status)
            self.send_header("Content-Type", kind)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *args) -> None:
            pass

    return ThreadingHTTPServer((host, port), Handler)
