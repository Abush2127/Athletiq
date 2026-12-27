"""Performance statistics from an equity curve and trade list."""

from __future__ import annotations

import math
from collections import defaultdict
from statistics import fmean, stdev

from .portfolio import Portfolio

YEAR = 365.0


def daily_returns(curve: list[tuple[float, float, float]], col: int = 1) -> list[float]:
    """Returns between UTC day-end values, over calendar days."""
    if not curve:
        return []
    by_day = {int(row[0] // 86400): row[col] for row in curve}
    values = [by_day[d] for d in sorted(by_day)]
    return [b / a - 1 for a, b in zip(values, values[1:], strict=False)]


def max_drawdown(values: list[float]) -> float:
    peak, worst = -math.inf, 0.0
    for v in values:
        peak = max(peak, v)
        worst = max(worst, 1 - v / peak)
    return worst


def sharpe(rets: list[float]) -> float | None:
    """Annualised, zero risk-free rate. None below 30 days, where it is mostly noise."""
    if len(rets) < 30 or stdev(rets) == 0:
        return None
    return fmean(rets) / stdev(rets) * math.sqrt(YEAR)


def summarize(pf: Portfolio) -> dict:
    curve = pf.curve
    equity = [pf.initial] + [c[1] for c in curve]
    bench = [pf.initial] + [c[2] for c in curve]
    days = (curve[-1][0] - curve[0][0]) / 86400 if len(curve) > 1 else 0.0
    total, bench_total = equity[-1] / pf.initial - 1, bench[-1] / pf.initial - 1
    rets, bench_rets = daily_returns(curve), daily_returns(curve, 2)
    wins = [t.pnl for t in pf.trades if t.pnl > 0]
    losses = [-t.pnl for t in pf.trades if t.pnl <= 0]
    by_engine: dict[str, list[float]] = defaultdict(list)
    for t in pf.trades:
        for e in t.engines:
            by_engine[e].append(t.pnl)
    return {
        "days": days,
        "total_return": total,
        "benchmark_return": bench_total,
        "excess_return": total - bench_total,
        "cagr": (1 + total) ** (YEAR / days) - 1 if days >= 90 and total > -1 else None,
        "sharpe": sharpe(rets),
        "benchmark_sharpe": sharpe(bench_rets),
        "max_drawdown": max_drawdown(equity),
        "benchmark_max_drawdown": max_drawdown(bench),
        "volatility": stdev(rets) * math.sqrt(YEAR) if len(rets) >= 30 else None,
        "trades": len(pf.trades),
        "win_rate": len(wins) / len(pf.trades) if pf.trades else None,
        "profit_factor": sum(wins) / sum(losses) if losses and sum(losses) > 0 else None,
        "fees": pf.fees,
        "realized": pf.realized,
        "unrealized": pf.unrealized,
        # Trades each engine voted for. One trade can count for several engines.
        "by_engine": {e: {"trades": len(p), "pnl": sum(p)} for e, p in sorted(by_engine.items())},
    }
