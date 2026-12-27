from __future__ import annotations

import math
from itertools import permutations
from statistics import median

from ..indicators import clamp
from ..models import Signal, Snapshot
from .base import SignalEngine


class ArbitrageEngine(SignalEngine):
    """Cross-venue price differences, net of taker fees.

    It DETECTS two-leg opportunities (`meta["opportunity"]`) but nothing executes both legs:
    that needs funded accounts on each venue and would carry leg risk. What it contributes to
    trading is a directional lean when our execution venue is cheap or rich against the others.
    """

    name = "arbitrage"
    max_age, scale_bps = 15.0, 10.0

    def evaluate(self, snap: Snapshot) -> Signal | None:
        quotes = {v: q for v, q in snap.venue_quotes.items()
                  if 0 <= snap.as_of - q.ts <= self.max_age and 0 < q.bid <= q.ask}
        home = snap.quote.venue if snap.quote else None
        if home not in quotes or len(quotes) < 2:
            return None
        fees = self.cfg.costs.venue_fee_bps
        best = None
        for buy, sell in permutations(quotes, 2):
            cost = quotes[buy].ask * (1 + fees.get(buy, 0) / 1e4)
            proceeds = quotes[sell].bid * (1 - fees.get(sell, 0) / 1e4)
            net_bps = (proceeds / cost - 1) * 1e4
            if best is None or net_bps > best["net_bps"]:
                best = {"buy": buy, "sell": sell, "net_bps": net_bps}
        others = median(q.mid for v, q in quotes.items() if v != home)
        gap = (quotes[home].mid / others - 1) * 1e4
        profitable = best["net_bps"] > 0
        reason = f"{home} {gap:+.1f} bps vs other venues"
        if profitable:
            reason += f"; buy {best['buy']}, sell {best['sell']} nets {best['net_bps']:.1f} bps"
        return self.signal(
            snap, -math.tanh(gap / self.scale_bps), clamp(abs(gap) / 20, 0.02, 0.8), reason,
            gap_bps=gap, best=best, opportunity=profitable,
        )
