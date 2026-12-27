"""Seeded random market data for tests and the demo.

Prices are a random walk with changing volatility and, by default, stretches of steady drift.
Those stretches are easy money for any trend follower, so a profit here means nothing.
With `trends=False` nothing is predictable, which makes a good control: a strategy that earns
money before costs on it is seeing the future.
"""

from __future__ import annotations

import math
import random
import time
from datetime import UTC, datetime

from ..config import Config
from ..models import Bar, Market, Quote, Snapshot, Trade
from .feed import Scan
from .history import History
from .providers import regular_session

SOURCE = "synthetic"
START_PRICES = {"BTC": 60000.0, "ETH": 3000.0, "SOL": 150.0, "SPY": 550.0,
                "AAPL": 220.0, "MSFT": 420.0, "NVDA": 130.0}


def generate(cfg: Config, days: int, seed: int = 7, end: float | None = None,
             trends: bool = True) -> list[History]:
    step = cfg.interval_seconds
    end = (end if end is not None else 1_760_000_400.0) // step * step
    out = []
    for symbol, market in cfg.symbols():
        rng = random.Random(f"{seed}:{symbol}")
        crypto = market is Market.CRYPTO
        annual_vol = 0.6 if crypto else 0.3
        year = 365 * 86400 if crypto else 252 * 6.5 * 3600
        base = annual_vol * math.sqrt(min(step, 6.5 * 3600 if not crypto else step) / year)
        price = START_PRICES.get(symbol.split("/")[0], 100.0)
        dollar_volume = 4e7 if crypto else 2e7
        bars, trades = [], []
        mids: dict[str, list[float]] = {v: [] for v in cfg.data.venues} if crypto else {}
        drift, vol = 0.0, 1.0
        n = int(days * 86400 / step)
        for i in range(n):
            close_ts = end - (n - 1 - i) * step
            opened = datetime.fromtimestamp(close_ts - step, UTC)
            if not crypto and (opened.weekday() >= 5 or (
                    step < 86400 and not regular_session(opened))):
                continue
            if rng.random() < 0.01:
                drift, vol = rng.gauss(0, 0.12) * trends, rng.choice([0.6, 1.0, 1.0, 1.8])
            sigma = base * vol
            ret = drift * sigma + rng.gauss(0, sigma)
            o, c = price, price * math.exp(ret)
            wick = [abs(rng.gauss(0, sigma / 2)) for _ in range(2)]
            volume = dollar_volume / c * math.exp(rng.gauss(0, 0.4)) * vol
            # Aggressor flow moves with the SAME bar's return only, so it predicts nothing.
            share = min(0.9, max(0.1, 0.5 + 0.08 * ret / sigma + rng.gauss(0, 0.05)))
            bars.append(Bar(close_ts, o, max(o, c) * (1 + wick[0]), min(o, c) * (1 - wick[1]), c,
                            volume, volume * share if crypto else None))
            for _ in range(rng.randint(0, 8)):
                size = 1e5 * rng.paretovariate(1.5)
                trades.append(Trade(close_ts - rng.random() * step, c, size / c,
                                    1 if rng.random() < share else -1))
            for v in mids:
                mids[v].append(c * (1 + (rng.gauss(0, 3e-4) if v != cfg.crypto_exchange else 0)))
            price = c
        trades.sort(key=lambda t: t.ts)
        out.append(History(symbol, market, bars, SOURCE, trades, mids))
    return out


class SyntheticFeed:
    """Plays generated bars back as if they were arriving live, one bar per scan."""

    source = SOURCE

    def __init__(self, cfg: Config, days: int = 30, seed: int = 7):
        self.cfg, self.i = cfg, 0
        self.data = generate(cfg, days, seed, end=time.time())
        self.times = sorted({b.ts for h in self.data for b in h.bars})[cfg.lookback * 2:]

    def scan(self) -> Scan:
        ts = self.times[min(self.i, len(self.times) - 1)]
        self.i += 1
        snaps = []
        for h in self.data:
            bars = [b for b in h.bars if b.ts <= ts][-self.cfg.lookback:]
            px, spread = bars[-1].close, 2e-4
            venue = self.cfg.crypto_exchange if h.market is Market.CRYPTO else "alpaca"
            quote = Quote(venue, px * (1 - spread / 2), px * (1 + spread / 2), ts)
            i = next(i for i, b in enumerate(h.bars) if b.ts == bars[-1].ts)
            snaps.append(Snapshot(
                h.symbol, h.market, ts, bars, quote, h.venue_quotes(i, spread),
                [t for t in h.trades if ts - 3600 <= t.ts <= ts], tradable=bars[-1].ts == ts))
        return Scan(snaps)
