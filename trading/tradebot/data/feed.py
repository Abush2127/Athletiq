"""Scans every symbol on every venue at once and builds one Snapshot per symbol."""

from __future__ import annotations

import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from typing import Protocol

from ..config import Config
from ..http import HttpClient, HttpError, NetworkError
from ..models import Market, Snapshot, Trade
from .providers import (
    AlpacaData,
    BinanceData,
    CoinbaseData,
    DataError,
    KrakenQuotes,
    crypto_source,
)

FEED_ERRORS = (HttpError, NetworkError, DataError, KeyError, ValueError, IndexError, TypeError)


@dataclass
class Scan:
    snapshots: list[Snapshot]
    errors: dict[str, str] = field(default_factory=dict)  # symbol unusable this cycle
    warnings: dict[str, str] = field(default_factory=dict)  # an optional input is missing
    seconds: float = 0.0


class Feed(Protocol):
    source: str

    def scan(self) -> Scan: ...


class LiveFeed:
    source = "live market data"

    def __init__(self, cfg: Config, http: HttpClient | None = None):
        http = http or HttpClient()
        self.cfg = cfg
        self.sources = {Market.CRYPTO: crypto_source(cfg, http),
                        Market.STOCK: AlpacaData(http, cfg.data.alpaca_feed)}
        venues = {"binance": BinanceData(http, cfg.data.binance_url),
                  "coinbase": CoinbaseData(http), "kraken": KrakenQuotes(http)}
        self.other_venues = {v: venues[v] for v in cfg.data.venues
                             if v != cfg.data.crypto_source}
        self._tape: dict[str, dict[Trade, None]] = {}

    def _history_seconds(self, market: Market) -> float:
        need = self.cfg.lookback * self.cfg.interval_seconds
        if market is Market.CRYPTO:
            return need
        # Stocks trade about 6.5h on 5 of 7 days, so look further back; add slack for holidays.
        factor = 1.6 if self.cfg.interval == "1d" else 6.5
        return need * factor + 5 * 86400

    def scan(self) -> Scan:
        started = time.perf_counter()
        symbols, cfg = self.cfg.symbols(), self.cfg
        with ThreadPoolExecutor(max_workers=16) as pool:
            now = time.time()
            jobs = {}
            for symbol, market in symbols:
                src = self.sources[market]
                jobs[symbol, "bars"] = pool.submit(
                    src.bars, symbol, cfg.interval, now - self._history_seconds(market), now)
                jobs[symbol, "trades"] = pool.submit(
                    src.trades, symbol, now - cfg.data.whale_window_seconds)
                jobs[symbol, "quote"] = pool.submit(src.quote, symbol)
                if market is Market.CRYPTO:
                    for venue, client in self.other_venues.items():
                        jobs[symbol, venue] = pool.submit(client.quote, symbol)
            results, failed = {}, {}
            for key, job in jobs.items():
                try:
                    results[key] = job.result()
                except FEED_ERRORS as exc:
                    failed[key] = f"{key[1]}: {type(exc).__name__}: {exc}"
        out = Scan([])
        for symbol, market in symbols:
            problems = {k[1]: v for k, v in failed.items() if k[0] == symbol}
            fatal = [problems.pop(k) for k in ("bars", "quote") if k in problems]
            if not fatal and not results[symbol, "bars"]:
                fatal = ["bars: none returned"]
            if problems:
                out.warnings[symbol] = "; ".join(problems.values())
            if fatal:
                out.errors[symbol] = "; ".join(fatal)
                continue
            quote = results[symbol, "quote"]
            quotes = {v: results[symbol, v] for v in self.other_venues if (symbol, v) in results}
            if quote.venue in cfg.data.venues:
                quotes[quote.venue] = quote
            now = time.time()
            out.snapshots.append(Snapshot(
                symbol, market, now, results[symbol, "bars"][-cfg.lookback:], quote, quotes,
                self._remember(symbol, results.get((symbol, "trades"), []), now)))
        out.seconds = time.perf_counter() - started
        return out

    def _remember(self, symbol: str, trades: list[Trade], now: float) -> list[Trade]:
        """Keep large prints between scans, since one request covers little time on busy pairs."""
        tape = self._tape.setdefault(symbol, {})
        tape.update(dict.fromkeys(trades))
        cutoff = now - self.cfg.data.whale_window_seconds
        for t in [t for t in tape if t.ts < cutoff]:
            del tape[t]
        return sorted(tape, key=lambda t: t.ts)
