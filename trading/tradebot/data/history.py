"""Historical bars for backtests: download once, store as CSV, reuse."""

from __future__ import annotations

import csv
import json
import time
from dataclasses import dataclass, field
from pathlib import Path

from ..config import Config
from ..http import HttpClient
from ..models import Bar, Market, Quote, Trade
from .providers import AlpacaData, DataError, crypto_clients


@dataclass
class History:
    symbol: str
    market: Market
    bars: list[Bar]
    source: str
    trades: list[Trade] = field(default_factory=list)
    venue_mids: dict[str, list[float]] = field(default_factory=dict)  # one per bar, at its close

    def venue_quotes(self, i: int, spread: float) -> dict[str, Quote]:
        ts = self.bars[i].ts
        return {v: Quote(v, m[i] * (1 - spread / 2), m[i] * (1 + spread / 2), ts)
                for v, m in self.venue_mids.items()}


def _path(root: Path, symbol: str, interval: str) -> Path:
    return root / f"{symbol.replace('/', '-')}_{interval}.csv"


def download(cfg: Config, days: int, root: Path, http: HttpClient | None = None) -> list[Path]:
    http = http or HttpClient(timeout=30)
    # Kraken has no long history over REST; Coinbase trades the same USD pairs.
    venue = "coinbase" if cfg.crypto_exchange == "kraken" else cfg.crypto_exchange
    src = {Market.CRYPTO: crypto_clients(cfg, http)[venue],
           Market.STOCK: AlpacaData(http, cfg.data.alpaca_feed)}
    names = {Market.CRYPTO: venue, Market.STOCK: f"alpaca-{cfg.data.alpaca_feed}"}
    root.mkdir(parents=True, exist_ok=True)
    end, paths = time.time(), []
    for symbol, market in cfg.symbols():
        bars = src[market].bars(symbol, cfg.interval, end - days * 86400, end)
        if not bars:
            raise DataError(f"no history returned for {symbol}")
        path = _path(root, symbol, cfg.interval)
        with path.open("w", newline="") as fh:
            w = csv.writer(fh)
            w.writerow(["close_ts", "open", "high", "low", "close", "volume", "taker_buy"])
            for b in bars:
                w.writerow([b.ts, b.open, b.high, b.low, b.close, b.volume,
                            "" if b.taker_buy is None else b.taker_buy])
        path.with_suffix(".json").write_text(json.dumps(
            {"source": names[market], "downloaded": end, "bars": len(bars)}))
        paths.append(path)
    return paths


def load(cfg: Config, root: Path) -> list[History]:
    out = []
    for symbol, market in cfg.symbols():
        path = _path(root, symbol, cfg.interval)
        if not path.exists():
            raise DataError(f"{path} is missing; run `tradebot fetch` first")
        with path.open(newline="") as fh:
            bars = [Bar(*(float(row[k]) for k in
                          ("close_ts", "open", "high", "low", "close", "volume")),
                        float(row["taker_buy"]) if row["taker_buy"] else None)
                    for row in csv.DictReader(fh)]
        validate_bars(symbol, bars)
        meta = path.with_suffix(".json")
        source = json.loads(meta.read_text())["source"] if meta.exists() else "unknown csv"
        out.append(History(symbol, market, bars, source))
    return out


def validate_bars(symbol: str, bars: list[Bar]) -> None:
    prev = None
    for b in bars:
        ok = 0 < b.low <= min(b.open, b.close) and max(b.open, b.close) <= b.high and b.volume >= 0
        if not ok or (prev is not None and b.ts <= prev):
            raise DataError(f"{symbol}: bad or out-of-order bar at {b.ts}")
        prev = b.ts
