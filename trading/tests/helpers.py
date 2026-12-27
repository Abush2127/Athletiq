import json
import urllib.parse

from tradebot.http import HttpError
from tradebot.models import Bar, Market, Quote, Snapshot


def bars(closes, step=3600, start=0.0, volume=100.0, taker=None):
    out, prev = [], closes[0]
    for i, c in enumerate(closes):
        hi, lo = max(prev, c) * 1.001, min(prev, c) * 0.999
        out.append(Bar(start + (i + 1) * step, prev, hi, lo, c, volume,
                       None if taker is None else volume * taker))
        prev = c
    return out


def snap(bs, symbol="BTC/USDT", market=Market.CRYPTO, **kw):
    px, ts = bs[-1].close, bs[-1].ts
    kw.setdefault("quote", Quote("binance", px * 0.9999, px * 1.0001, ts))
    return Snapshot(symbol, market, ts, bs, **kw)


class FakeHttp:
    """Routes (METHOD, path) to a handler taking (query dict, body)."""

    def __init__(self, routes):
        self.routes, self.calls = routes, []

    def request(self, method, url, headers=None, body=None):
        u = urllib.parse.urlsplit(url)
        query = dict(urllib.parse.parse_qsl(u.query))
        self.calls.append((method, u.path, query, body))
        result = self.routes[method, u.path]
        result = result(query, body) if callable(result) else result
        if isinstance(result, Exception):
            raise result
        return result


def http_error(status, code=0):
    return HttpError(status, json.dumps({"code": code, "msg": "x"}), "https://example.test/")
