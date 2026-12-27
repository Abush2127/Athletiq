"""Minimal JSON-over-HTTPS client."""

from __future__ import annotations

import json
import time
import urllib.error
import urllib.parse
import urllib.request


class HttpError(Exception):
    def __init__(self, status: int, body: str, url: str):
        super().__init__(f"HTTP {status} from {urllib.parse.urlsplit(url).netloc}: {body[:300]}")
        self.status, self.body = status, body

    @property
    def code(self) -> int | None:
        """Numeric `code` field that Binance and Alpaca put in error bodies."""
        try:
            return json.loads(self.body).get("code")
        except (ValueError, AttributeError):
            return None


class NetworkError(Exception):
    """No usable response. For an order this means the outcome is unknown."""


class HttpClient:
    def __init__(self, timeout: float = 10.0, retries: int = 3):
        self.timeout, self.retries = timeout, retries

    def request(self, method: str, url: str, headers: dict | None = None, body=None):
        """GETs are retried on network errors, 429 and 5xx. Nothing else is ever retried."""
        attempts = self.retries if method == "GET" else 1
        for attempt in range(attempts):
            last = attempt == attempts - 1
            wait = 2.0**attempt
            try:
                return self._once(method, url, headers, body)
            except HttpError as exc:
                if last or not (exc.status == 429 or exc.status >= 500):
                    raise
                wait = max(wait, getattr(exc, "retry_after", 0.0))
                if wait > 60:
                    raise
            except NetworkError:
                if last:
                    raise
            time.sleep(wait)
        raise AssertionError("unreachable")

    def _once(self, method: str, url: str, headers: dict | None, body):
        # A string body is an already encoded form (it had to be signed as sent).
        form = isinstance(body, str)
        data = body.encode() if form else json.dumps(body).encode() if body is not None else None
        kind = "application/x-www-form-urlencoded" if form else "application/json"
        req = urllib.request.Request(url, data=data, method=method, headers={
            "Accept": "application/json", "User-Agent": "tradebot/0.1",
            **({"Content-Type": kind} if data else {}), **(headers or {}),
        })
        host = urllib.parse.urlsplit(url).netloc  # never log the query: it may carry a signature
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                raw = resp.read()
        except urllib.error.HTTPError as exc:
            err = HttpError(exc.code, exc.read().decode("utf-8", "replace"), url)
            try:
                err.retry_after = float(exc.headers.get("Retry-After") or 0)
            except ValueError:
                err.retry_after = 0.0
            raise err from None
        except OSError as exc:  # URLError, timeouts, resets
            raise NetworkError(f"{host}: {getattr(exc, 'reason', exc)}") from None
        except Exception as exc:  # http.client protocol errors, e.g. a truncated response
            raise NetworkError(f"{host}: {exc!r}") from None
        try:
            return json.loads(raw) if raw else None
        except ValueError:
            raise NetworkError(f"{host}: response was not JSON") from None
