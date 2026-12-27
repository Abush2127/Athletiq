from __future__ import annotations

from ..indicators import clamp
from ..models import Market, Signal, Snapshot
from .base import SignalEngine


class WhaleEngine(SignalEngine):
    """Net direction of unusually large prints on the exchange tape.

    Needs trade-level data, so it abstains in backtests that only have bars. It sees exchange
    trades, not wallets: on-chain transfers are out of its reach.
    """

    name = "whale"
    min_prints = 3

    def evaluate(self, snap: Snapshot) -> Signal | None:
        d = self.cfg.data
        trades = [t for t in snap.trades
                  if snap.as_of - d.whale_window_seconds <= t.ts <= snap.as_of]
        if not trades:
            return None
        floor = (d.whale_min_notional_crypto if snap.market is Market.CRYPTO
                 else d.whale_min_notional_stock)
        large = [(t.price * t.qty, t.side) for t in trades if t.price * t.qty >= floor]
        total = sum(t.price * t.qty for t in trades)
        gross = sum(n for n, _ in large)
        net = sum(n * side for n, side in large)
        meta = dict(prints=len(large), net_notional=net, share_of_volume=gross / total,
                    window_seconds=max(t.ts for t in trades) - min(t.ts for t in trades))
        if len(large) < self.min_prints:
            return self.signal(snap, 0.0, 0.05, f"{len(large)} large prints", **meta)
        confidence = clamp(0.3 + len(large) / 40 + gross / total / 2, 0, 0.9)
        return self.signal(
            snap, clamp(net / gross), confidence,
            f"{len(large)} large prints, net {net:+,.0f}", **meta,
        )
