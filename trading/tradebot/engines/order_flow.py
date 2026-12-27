from __future__ import annotations

import math
from statistics import fmean

from ..indicators import clamp, pstdev, zscore
from ..models import Bar, Signal, Snapshot
from .base import SignalEngine


def bar_imbalance(bar: Bar) -> float:
    """Net aggressive buying as a share of volume, -1..1."""
    if bar.volume <= 0:
        return 0.0
    if bar.taker_buy is not None:
        return clamp(2 * bar.taker_buy / bar.volume - 1)
    # No aggressor data (stocks): approximate with where the bar closed inside its range.
    rng = bar.high - bar.low
    return ((bar.close - bar.low) - (bar.high - bar.close)) / rng if rng > 0 else 0.0


class OrderFlowEngine(SignalEngine):
    """Buying vs selling pressure, plus abnormal-volume detection.

    High volume with one-sided flow is flagged `institutional_like`. That is an inference
    from size: public feeds do not say who traded.
    """

    name = "order_flow"
    window, recent = 50, 5

    def evaluate(self, snap: Snapshot) -> Signal | None:
        bars = snap.bars[-self.window:]
        if len(bars) < self.window or sum(b.volume for b in bars) <= 0:
            return None
        imb = [bar_imbalance(b) for b in bars]
        sd = pstdev(imb)
        now = fmean(imb[-self.recent:])
        # How unusual recent pressure is against this symbol's own noise.
        t = now / (sd / math.sqrt(self.recent)) if sd > 0 else 0.0
        vol_z = zscore(bars[-1].volume, [b.volume for b in bars[:-1]])
        estimated = any(b.taker_buy is None for b in bars)
        confidence = 0.5 + 0.5 * clamp(vol_z / 3, 0, 1)
        if estimated:
            confidence *= 0.5
        abnormal = vol_z >= 3
        side = "buying" if now > 0 else "selling"
        reason = f"net {side} {abs(now):.1%} of volume, volume z={vol_z:+.1f}"
        return self.signal(
            snap, math.tanh(t / 2), confidence, reason + (" (estimated)" if estimated else ""),
            imbalance=now, volume_z=vol_z, abnormal_volume=abnormal,
            institutional_like=abnormal and abs(t) >= 2, estimated=estimated,
        )
