from __future__ import annotations

from ..indicators import clamp, vol_ratio, zscore
from ..models import Signal, Snapshot
from .base import SignalEngine


class VolatilityEngine(SignalEngine):
    """Volatility regime and stretched-price reversals.

    It takes a directional view only when price was over 2 standard deviations from its mean
    and has started to come back. Otherwise it reports the regime with negligible confidence.
    `vol_ratio` also feeds the router, which refuses entries in extreme regimes.
    """

    name = "volatility"
    window, stretch = 20, 2.0

    def evaluate(self, snap: Snapshot) -> Signal | None:
        closes = [b.close for b in snap.bars]
        if len(closes) < 61:
            return None
        ratio = vol_ratio(closes)
        regime = "high" if ratio >= 1.5 else "low" if ratio <= 0.67 else "normal"
        prev = zscore(closes[-2], closes[-self.window - 1:-1])
        now = zscore(closes[-1], closes[-self.window:])
        reversal = 0
        if prev <= -self.stretch and now > prev and closes[-1] > closes[-2]:
            reversal = 1
        elif prev >= self.stretch and now < prev and closes[-1] < closes[-2]:
            reversal = -1
        reason = f"{regime} volatility ({ratio:.1f}x normal)"
        meta = dict(vol_ratio=ratio, regime=regime, high_activity=ratio >= 1.5, reversal=reversal)
        if not reversal:
            return self.signal(snap, 0.0, 0.05, reason, **meta)
        reason += f", reversal {'up' if reversal > 0 else 'down'} from z={prev:+.1f}"
        return self.signal(
            snap, reversal * clamp(abs(prev) / 3, 0, 1), clamp(0.4 + 0.2 * (ratio - 1), 0.4, 0.9),
            reason, **meta,
        )
