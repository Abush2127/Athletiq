"""Event-driven backtest using the same engines, risk rules and execution path as live.

No look-ahead: a decision made when a bar closes is filled at that symbol's NEXT bar open.
Stops are checked inside each bar; if price gaps through the stop, the fill is at the open.
"""

from __future__ import annotations

from bisect import bisect_right
from collections.abc import Sequence
from dataclasses import dataclass
from itertools import count

from .analytics import summarize
from .config import Config
from .data.history import History
from .engine import TradingEngine
from .execution import ExecutionRouter, PaperBroker
from .models import Market, Order, Quote, Side, Snapshot
from .portfolio import Portfolio
from .risk import RiskManager

HALF_SPREAD_BPS = {Market.CRYPTO: 1.0, Market.STOCK: 1.0}


@dataclass
class BacktestResult:
    portfolio: Portfolio
    risk: RiskManager
    engine: TradingEngine
    executor: ExecutionRouter
    summary: dict
    sources: list[str]

    @property
    def synthetic(self) -> bool:
        return "synthetic" in self.sources


def _quote(venue: str, price: float, ts: float, market: Market) -> Quote:
    h = HALF_SPREAD_BPS[market] / 1e4
    return Quote(venue, price * (1 - h), price * (1 + h), ts)


def run_backtest(cfg: Config, histories: Sequence[History]) -> BacktestResult:
    pf = Portfolio(cfg.starting_cash(), symbols=[h.symbol for h in histories])
    risk = RiskManager(cfg)
    ids = count(1)
    engine = TradingEngine(cfg, pf, risk, order_id=lambda: f"bt{next(ids)}")
    executor = ExecutionRouter(cfg, {m: PaperBroker(cfg, "backtest") for m in Market}, pf,
                               on_problem=lambda ts, msg, unknown: risk.alert(ts, "warning", msg))
    index = {h.symbol: {b.ts: i for i, b in enumerate(h.bars)} for h in histories}
    trade_ts = {h.symbol: [t.ts for t in h.trades] for h in histories}
    pending: dict[str, Order] = {}
    step = cfg.interval_seconds

    for ts in sorted({b.ts for h in histories for b in h.bars}):
        active = [(h, index[h.symbol][ts]) for h in histories if ts in index[h.symbol]]

        # 1. This bar's open: fill what was decided when the previous bar closed.
        opening = {h.symbol: _quote("open", h.bars[i].open, ts - step, h.market)
                   for h, i in active}
        executor.execute([pending.pop(s) for s in opening if s in pending], opening)

        # 2. Inside the bar: stops. The low is assumed to come before any new high.
        for h, i in active:
            bar, pos = h.bars[i], pf.positions.get(h.symbol)
            if pos and bar.low <= pos.stop:
                quote = _quote("stop", min(bar.open, pos.stop), ts, h.market)
                executor.execute([Order(f"bt{next(ids)}", h.symbol, h.market, Side.SELL, pos.qty,
                                        "stop", ts, quote.bid)], {h.symbol: quote})

        # 3. Bar close: mark, trail stops, decide.
        snaps = []
        for h, i in active:
            bar = h.bars[i]
            pf.mark(h.symbol, bar.close)
            if h.symbol in pf.positions:
                risk.trail(pf.positions[h.symbol], bar.high)
            venue = cfg.crypto_exchange if h.market is Market.CRYPTO else "alpaca"
            quote = _quote(venue, bar.close, ts, h.market)
            quotes = h.venue_quotes(i, 2e-4)
            first = bisect_right(trade_ts[h.symbol], ts - cfg.data.whale_window_seconds)
            last = bisect_right(trade_ts[h.symbol], ts)
            window = h.bars[max(0, i + 1 - cfg.lookback):i + 1]
            snaps.append(Snapshot(h.symbol, h.market, ts, window, quote, quotes,
                                  h.trades[first:last]))
        ready = [s for s in snaps if len(s.bars) >= 61]
        for order in engine.plan(ready, ts):
            pending[order.symbol] = order
        pf.record(ts)

    return BacktestResult(pf, risk, engine, executor, summarize(pf),
                          sorted({h.source for h in histories}))
