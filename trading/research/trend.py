"""Choose daily trend settings on old data, then test them on newer data.

    export TREND_DATA=some/folder
    python research/trend.py fetch                      # hourly Coinbase prices since 2017
    python research/trend.py develop                    # 2017-2022: ranks the grid
    python research/trend.py validate all 0.5 0.0 4.0   # 2023-2024: the chosen setting only
    python research/trend.py holdout all 0.5 0.0 4.0    # 2025-2026: already used once

The 2025-2026 result has been seen, so it can no longer judge any newly tuned setting.
"""

from __future__ import annotations

import csv
import math
import os
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from itertools import product
from multiprocessing import Pool
from pathlib import Path
from statistics import fmean, stdev

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from tradebot.backtest import run_backtest
from tradebot.config import Config
from tradebot.data.history import History
from tradebot.data.providers import CoinbaseData
from tradebot.http import HttpClient
from tradebot.models import Bar, Market

DAY = 86400
PERIODS = {"develop": (2017, 2023), "validate": (2023, 2025), "holdout": (2025, 2027)}
GRID = {"engines": ("momentum", "all"), "entry": (0.2, 0.35, 0.5), "exit": (-0.3, -0.15, 0.0),
        "atr": (2.5, 4.0, 6.0)}
WARMUP_DAYS = 61


def year(y: int) -> float:
    return datetime(y, 1, 1, tzinfo=UTC).timestamp()


def csv_path(symbol: str) -> Path:
    return Path(os.environ["TREND_DATA"]) / f"long_{symbol.replace('/', '-')}.csv"


def fetch(symbol: str) -> None:
    source, bars, start = CoinbaseData(HttpClient(timeout=30)), [], year(2017)
    while start < time.time():
        bars += source.bars(symbol, "1h", start, min(start + 100 * DAY, time.time()))
        start += 100 * DAY
    with csv_path(symbol).open("w", newline="") as fh:
        csv.writer(fh).writerows(
            [b.ts, b.open, b.high, b.low, b.close, b.volume] for b in bars)


def load_hourly(symbol: str) -> list[Bar]:
    with csv_path(symbol).open() as fh:
        return [Bar(*map(float, row)) for row in csv.reader(fh)]


def daily(hourly: list[Bar], start: float, end: float, shift_hours: int = 0) -> list[Bar]:
    """Days begin at `shift_hours` UTC. Days with under 20 hourly bars are dropped."""
    days: dict[float, list[Bar]] = {}
    for b in hourly:
        key = (b.ts - 3600 - shift_hours * 3600) // DAY * DAY + shift_hours * 3600
        if start <= key and key + DAY <= end:
            days.setdefault(key, []).append(b)
    return [Bar(k + DAY, d[0].open, max(b.high for b in d), min(b.low for b in d), d[-1].close,
                sum(b.volume for b in d)) for k, d in sorted(days.items()) if len(d) >= 20]


def config(engines="all", entry=0.35, exit=-0.15, atr=2.5, fee=40.0, slip=5.0,
           interval="1d") -> Config:
    cfg = Config()
    cfg.interval, cfg.universe.stock = interval, []
    cfg.engines.whale.enabled = cfg.engines.arbitrage.enabled = False  # no history for these
    if engines == "momentum":
        cfg.engines.order_flow.enabled = cfg.engines.volatility.enabled = False
        cfg.router.min_agreeing = 1
    cfg.router.entry_threshold, cfg.router.exit_threshold = entry, exit
    cfg.risk.atr_stop_mult = atr
    cfg.costs.venue_fee_bps["kraken"], cfg.costs.crypto_slippage_bps = fee, slip
    return cfg.validate()


def histories(cfg: Config, period: str, shift: int = 0) -> list[History]:
    start, end = (year(y) for y in PERIODS[period])
    start -= WARMUP_DAYS * DAY  # indicators warm up on earlier prices; no trades happen there
    out = []
    for s in cfg.universe.crypto:
        hourly = load_hourly(s)
        if cfg.interval == "1d":
            bars = daily(hourly, start, end, shift)
        else:
            bars = [b for b in hourly if start <= b.ts - 3600 and b.ts <= end]
        if bars:
            out.append(History(s, Market.CRYPTO, bars, "coinbase"))
    return out


def evaluate(cfg: Config, period: str, shift: int = 0) -> dict:
    hist = histories(cfg, period, shift)
    res = run_backtest(cfg, hist)
    s = res.summary
    equity: dict[float, float] = {}
    for ts, eq, _ in res.portfolio.curve:
        equity[(ts - 1) // DAY] = eq
    close: list[dict[float, float]] = [{(b.ts - 1) // DAY: b.close for b in h.bars} for h in hist]
    first = max(year(PERIODS[period][0]), min(h.bars[0].ts for h in hist) + WARMUP_DAYS * DAY)
    mine, hold = [], []
    days = sorted(d for d in equity if d * DAY >= first)
    for a, b in zip(days, days[1:], strict=False):
        moves = [c[b] / c[a] - 1 for c in close if a in c and b in c]
        if moves:
            mine.append(equity[b] / equity[a] - 1)
            hold.append(fmean(moves))
    mx, my = fmean(hold), fmean(mine)
    sxx = sum((x - mx) ** 2 for x in hold)
    beta = sum((x - mx) * (y - my) for x, y in zip(hold, mine, strict=True)) / sxx
    alpha = my - beta * mx
    rss = sum((y - alpha - beta * x) ** 2 for x, y in zip(hold, mine, strict=True))
    n = len(hold)
    se = math.sqrt(rss / (n - 2) * (1 / n + mx * mx / sxx)) or 1.0

    def sharpe(r):
        return fmean(r) / (stdev(r) or 1.0) * math.sqrt(365)

    return {"return": s["total_return"], "sharpe": sharpe(mine), "hold_sharpe": sharpe(hold),
            "beta": beta, "alpha_year": alpha * 365, "alpha_t": alpha / se,
            "max_dd": s["max_drawdown"], "trades": s["trades"], "pf": s["profit_factor"],
            "fees": s["fees"], "halted": res.risk.state.halted}


def show(name: str, r: dict) -> None:
    print(f"{name:34s} ret {r['return']:+7.1%}"
          f"  sharpe {r['sharpe']:+.2f} (hold {r['hold_sharpe']:+.2f})"
          f"  beta {r['beta']:.2f}  alpha/yr {r['alpha_year']:+.1%} (t {r['alpha_t']:+.1f})"
          f"  dd {r['max_dd']:.1%}  trades {r['trades']}  pf {r['pf'] or 0:.2f}"
          f"{'  HALTED' if r['halted'] else ''}")


def _cell(args) -> dict:
    return evaluate(config(*args), "develop")


def develop() -> tuple:
    cells = list(product(*GRID.values()))
    with Pool() as pool:
        results = dict(zip(cells, pool.map(_cell, cells), strict=True))
    axes = list(GRID.values())

    def plateau(cell) -> float:
        """Average Sharpe of a cell and the cells one step away from it."""
        near = [cell]
        for i in range(1, 4):
            at = axes[i].index(cell[i])
            near += [(*cell[:i], axes[i][j], *cell[i + 1:]) for j in (at - 1, at + 1)
                     if 0 <= j < len(axes[i])]
        return fmean(results[c]["sharpe"] for c in near)

    ranked = sorted(cells, key=plateau, reverse=True)
    for c in ranked:
        show(f"{plateau(c):+.2f} {c}", results[c])
    return ranked[0]


if __name__ == "__main__":
    stage = sys.argv[1]
    if stage == "fetch":
        with ThreadPoolExecutor() as threads:
            list(threads.map(fetch, Config().universe.crypto))
    elif stage == "develop":
        print("chosen:", develop())
    else:
        chosen = (sys.argv[2], *map(float, sys.argv[3:6]))
        for label, kw, shift in (("chosen", {}, 0), ("coinbase fee 1.2%", {"fee": 120.0}, 0),
                                 ("day starts 06:00", {}, 6), ("day starts 12:00", {}, 12),
                                 ("day starts 18:00", {}, 18)):
            show(label, evaluate(config(*chosen, **kw), stage, shift))
        show("old settings, daily bars", evaluate(config(), stage))
