"""REST market-data clients. Each returns the shared types from models.py."""

from __future__ import annotations

import os
import time
import urllib.parse
from datetime import UTC, datetime
from datetime import time as clock
from zoneinfo import ZoneInfo

from ..config import Config
from ..http import HttpClient
from ..models import INTERVAL_SECONDS, Bar, Quote, Trade

NEW_YORK = ZoneInfo("America/New_York")


class DataError(Exception):
    pass


class BinanceData:
    """Public endpoints only; no key needed."""

    def __init__(self, http: HttpClient, url: str):
        self.http, self.url = http, url

    def _get(self, path: str, **params):
        query = urllib.parse.urlencode(params)
        return self.http.request("GET", f"{self.url}/api/v3/{path}?{query}")

    def bars(self, symbol: str, interval: str, start: float, end: float) -> list[Bar]:
        """Closed bars whose open time is in [start, end)."""
        out, cursor, step = [], int(start * 1000), INTERVAL_SECONDS[interval]
        while cursor < end * 1000:
            rows = self._get("klines", symbol=symbol.replace("/", ""), interval=interval,
                             startTime=cursor, endTime=int(end * 1000) - 1, limit=1000)
            out += [Bar(r[0] / 1000 + step, *(float(x) for x in r[1:6]), float(r[9]))
                    for r in rows if r[0] / 1000 + step <= time.time()]
            if len(rows) < 1000:
                break
            cursor = rows[-1][0] + 1
        return out

    def trades(self, symbol: str, since: float) -> list[Trade]:
        """The most recent 1000 aggregate trades, so coverage is short on busy pairs."""
        rows = self._get("aggTrades", symbol=symbol.replace("/", ""), limit=1000)
        # m = "buyer is maker", i.e. the seller was the aggressor.
        return [Trade(r["T"] / 1000, float(r["p"]), float(r["q"]), -1 if r["m"] else 1)
                for r in rows if r["T"] / 1000 >= since]

    def quote(self, symbol: str) -> Quote:
        r = self._get("ticker/bookTicker", symbol=symbol.replace("/", ""))
        return Quote("binance", float(r["bidPrice"]), float(r["askPrice"]), time.time())


class CoinbaseData:
    """Public endpoints only. Candles carry no aggressor side, so order flow is estimated."""

    page = 300

    def __init__(self, http: HttpClient):
        self.http = http

    def _get(self, symbol: str, path: str, **params):
        query = f"?{urllib.parse.urlencode(params)}" if params else ""
        product = symbol.replace("/", "-")
        return self.http.request(
            "GET", f"https://api.exchange.coinbase.com/products/{product}/{path}{query}")

    def bars(self, symbol: str, interval: str, start: float, end: float) -> list[Bar]:
        step, found = INTERVAL_SECONDS[interval], {}
        cursor = start // step * step
        while cursor < end:
            stop = min(cursor + (self.page - 1) * step, end)
            for t, low, high, opened, close, volume in self._get(
                    symbol, "candles", granularity=step, start=_iso(cursor), end=_iso(stop)):
                if start <= t < end and t + step <= time.time():
                    found[t] = Bar(float(t + step), *(float(x) for x in
                                                      (opened, high, low, close, volume)))
            cursor += self.page * step
        return [found[t] for t in sorted(found)]

    def trades(self, symbol: str, since: float) -> list[Trade]:
        """The most recent 1000 trades. `side` is the maker's, so the aggressor is the other."""
        rows = [(datetime.fromisoformat(r["time"]).timestamp(), r)
                for r in self._get(symbol, "trades", limit=1000)]
        return [Trade(ts, float(r["price"]), float(r["size"]), -1 if r["side"] == "buy" else 1)
                for ts, r in rows if ts >= since]

    def quote(self, symbol: str) -> Quote:
        r = self._get(symbol, "ticker")
        return Quote("coinbase", float(r["bid"]), float(r["ask"]), time.time())


def kraken_pair(symbol: str, sep: str = "") -> str:
    base, quote = symbol.split("/")
    return f"{'XBT' if base == 'BTC' else base}{sep}{quote}"


class KrakenData:
    """Public endpoints only. Kraken serves the latest 720 bars and nothing older."""

    def __init__(self, http: HttpClient):
        self.http = http

    def _get(self, method: str, symbol: str, **params):
        query = urllib.parse.urlencode({"pair": kraken_pair(symbol), **params})
        r = self.http.request("GET", f"https://api.kraken.com/0/public/{method}?{query}")
        if r.get("error"):
            raise DataError(f"kraken: {', '.join(r['error'])}")
        return next(v for k, v in r["result"].items() if k != "last")

    def bars(self, symbol: str, interval: str, start: float, end: float) -> list[Bar]:
        step = INTERVAL_SECONDS[interval]
        rows = self._get("OHLC", symbol, interval=step // 60, since=int(start) - 1)
        return [Bar(float(r[0] + step), *(float(r[i]) for i in (1, 2, 3, 4, 6)))
                for r in rows if start <= r[0] < end and r[0] + step <= time.time()]

    def trades(self, symbol: str, since: float) -> list[Trade]:
        """The most recent 1000 trades, with the aggressor's side."""
        return [Trade(float(r[2]), float(r[0]), float(r[1]), 1 if r[3] == "b" else -1)
                for r in self._get("Trades", symbol, count=1000) if float(r[2]) >= since]

    def quote(self, symbol: str) -> Quote:
        book = self._get("Ticker", symbol)
        return Quote("kraken", float(book["b"][0]), float(book["a"][0]), time.time())


def crypto_clients(cfg: Config, http: HttpClient) -> dict:
    return {"binance": BinanceData(http, cfg.data.binance_url),
            "coinbase": CoinbaseData(http), "kraken": KrakenData(http)}


class AlpacaData:
    url = "https://data.alpaca.markets/v2/stocks"
    timeframes = {"1m": "1Min", "5m": "5Min", "15m": "15Min", "1h": "1Hour", "1d": "1Day"}

    def __init__(self, http: HttpClient, feed: str):
        self.http, self.feed = http, feed

    def _get(self, path: str, **params):
        for prefix in ("ALPACA_PAPER_API", "ALPACA_API"):  # either key can read market data
            key, secret = (os.environ.get(f"{prefix}_{s}") for s in ("KEY", "SECRET"))
            if key and secret:
                break
        else:
            raise DataError("stock data needs ALPACA_PAPER_API_KEY and ALPACA_PAPER_API_SECRET")
        query = urllib.parse.urlencode({**params, "feed": self.feed})
        return self.http.request("GET", f"{self.url}/{path}?{query}",
                                 {"APCA-API-KEY-ID": key, "APCA-API-SECRET-KEY": secret})

    def bars(self, symbol: str, interval: str, start: float, end: float) -> list[Bar]:
        out, step, token = [], INTERVAL_SECONDS[interval], None
        while True:
            page = self._get(
                "bars", symbols=symbol, timeframe=self.timeframes[interval], start=_iso(start),
                end=_iso(end), limit=10000, adjustment="split",
                **({"page_token": token} if token else {}))
            for r in (page.get("bars") or {}).get(symbol, []):
                opened = datetime.fromisoformat(r["t"])
                closed = opened.timestamp() + step
                if closed <= time.time() and (interval == "1d" or regular_session(opened)):
                    out.append(Bar(closed, *(float(r[k]) for k in "ohlcv")))
            token = page.get("next_page_token")
            if not token:
                return out

    def trades(self, symbol: str, since: float) -> list[Trade]:
        rows = (self._get("trades", symbols=symbol, start=_iso(since), limit=1000, sort="desc")
                .get("trades") or {}).get(symbol, [])
        out, prev, side = [], None, 0
        for r in reversed(rows):  # oldest first; aggressor inferred with the tick rule
            price = float(r["p"])
            if prev is not None and price != prev:
                side = 1 if price > prev else -1
            prev = price
            out.append(Trade(datetime.fromisoformat(r["t"]).timestamp(), price, float(r["s"]),
                             side))
        return out

    def quote(self, symbol: str) -> Quote:
        q = self._get("quotes/latest", symbols=symbol)["quotes"][symbol]
        bid, ask = float(q["bp"]), float(q["ap"])
        if not 0 < bid <= ask:
            raise DataError(f"{symbol}: no two-sided quote")
        return Quote("alpaca", bid, ask, datetime.fromisoformat(q["t"]).timestamp())


def _iso(ts: float) -> str:
    return datetime.fromtimestamp(ts, UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def regular_session(opened: datetime) -> bool:
    """True for bars that start inside 09:30-16:00 New York (the 09:00 hourly bar is dropped)."""
    return clock(9, 30) <= opened.astimezone(NEW_YORK).time() < clock(16, 0)
