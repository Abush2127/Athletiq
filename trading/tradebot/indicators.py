"""Small, dependency-free indicator functions. Inputs are oldest-first."""

from __future__ import annotations

import math
from collections.abc import Sequence
from statistics import fmean

from .models import Bar


def clamp(x: float, lo: float = -1.0, hi: float = 1.0) -> float:
    return max(lo, min(hi, x))


def pstdev(values: Sequence[float]) -> float:
    """Population standard deviation. statistics.pstdev is exact but far too slow here."""
    m = fmean(values)
    return math.sqrt(fmean([(v - m) ** 2 for v in values]))


def log_returns(closes: Sequence[float]) -> list[float]:
    return [math.log(b / a) for a, b in zip(closes, closes[1:], strict=False)]


def ema(values: Sequence[float], span: int) -> float:
    k = 2 / (span + 1)
    out = values[0]
    for v in values[1:]:
        out += k * (v - out)
    return out


def zscore(value: float, sample: Sequence[float]) -> float:
    mean, sd = fmean(sample), pstdev(sample)
    # A constant sample can have a tiny nonzero sd from rounding.
    return (value - mean) / sd if sd > 1e-12 * abs(mean) else 0.0


def atr(bars: Sequence[Bar], n: int = 14) -> float:
    """Average true range over the last n bars (simple mean)."""
    if len(bars) < 2:
        return 0.0
    recent = bars[-(n + 1):]
    return fmean(
        max(b.high - b.low, abs(b.high - a.close), abs(b.low - a.close))
        for a, b in zip(recent, recent[1:], strict=False)
    )


def vol_ratio(closes: Sequence[float], short: int = 10, long: int = 60) -> float:
    """Recent realised volatility relative to the volatility of the period before it."""
    rets = log_returns(closes[-(long + 1):])
    if len(rets) <= short + 1:
        return 1.0
    base = pstdev(rets[:-short])
    return pstdev(rets[-short:]) / base if base > 0 else 1.0
