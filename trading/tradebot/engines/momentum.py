from __future__ import annotations

import math

from ..indicators import clamp, ema, log_returns, pstdev
from ..models import Signal, Snapshot
from .base import SignalEngine


class MomentumEngine(SignalEngine):
    """Trend direction, acceleration and channel breakouts."""

    name = "momentum"
    long, short, channel = 40, 10, 20

    def evaluate(self, snap: Snapshot) -> Signal | None:
        if len(snap.bars) < self.long + 1:
            return None
        closes = [b.close for b in snap.bars[-(self.long + 1):]]
        rets = log_returns(closes)
        sd = pstdev(rets)
        if sd == 0:
            return self.signal(snap, 0.0, 0.0, "price is flat")
        # Moves in units of what a random walk with this volatility would produce.
        long_move = sum(rets) / (sd * math.sqrt(self.long))
        short_move = sum(rets[-self.short:]) / (sd * math.sqrt(self.short))
        acceleration = short_move - long_move
        trend = 1 if ema(closes, self.short) > ema(closes, self.long) else -1
        prior = snap.bars[-(self.channel + 1):-1]
        close = closes[-1]
        breakout = int(close > max(b.high for b in prior)) - int(close < min(b.low for b in prior))
        score = (0.4 * math.tanh(long_move) + 0.2 * trend + 0.25 * breakout
                 + 0.15 * math.tanh(acceleration))
        # Efficiency ratio: 1 for a straight line, near 0 for chop.
        efficiency = abs(sum(rets)) / sum(abs(r) for r in rets)
        reason = f"{self.long}-bar move {sum(rets):+.1%}, trend {'up' if trend > 0 else 'down'}"
        if breakout:
            reason += f", {self.channel}-bar breakout {'up' if breakout > 0 else 'down'}"
        return self.signal(
            snap, clamp(score), clamp(0.35 + efficiency, 0, 1), reason,
            acceleration=acceleration, breakout=breakout, trend=trend, efficiency=efficiency,
        )
