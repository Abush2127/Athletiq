"""The core loop: snapshots -> signals -> decisions -> risk-sized orders."""

from __future__ import annotations

import uuid
from collections.abc import Callable

from .config import Config
from .engines import build_engines
from .models import Market, Order, Side, Signal, Snapshot
from .portfolio import Portfolio
from .risk import RiskManager
from .router import Decision, SignalRouter


def new_order_id() -> str:
    return str(uuid.uuid4())  # a format every supported exchange accepts


class TradingEngine:
    def __init__(
        self, cfg: Config, portfolio: Portfolio, risk: RiskManager,
        order_id: Callable[[], str] = new_order_id,
    ):
        self.cfg, self.pf, self.risk, self.order_id = cfg, portfolio, risk, order_id
        self.engines = build_engines(cfg)
        self.router = SignalRouter(cfg)
        self.decisions: dict[str, Decision] = {}
        self.signal_counts = {e.name: 0 for e in self.engines}

    def signals(self, snap: Snapshot) -> list[Signal]:
        out = [s for e in self.engines if (s := e.evaluate(snap))]
        for s in out:
            self.signal_counts[s.engine] += 1
        return out

    def exit_order(self, snap: Snapshot, reason: str) -> Order:
        pos = self.pf.positions[snap.symbol]
        return Order(self.order_id(), snap.symbol, snap.market, Side.SELL, pos.qty, reason,
                     snap.as_of, snap.quote.bid)

    def stop_orders(self, snaps: list[Snapshot]) -> list[Order]:
        """Quote-based stops for live use. (The backtester checks stops inside each bar.)"""
        out = []
        for snap in snaps:
            pos = self.pf.positions.get(snap.symbol)
            if not pos or not snap.quote or not snap.tradable or self.risk.is_dust(
                    self.pf, snap.symbol):
                continue
            if snap.quote.bid <= pos.stop:
                out.append(self.exit_order(snap, "stop"))
            else:
                self.risk.trail(pos, snap.quote.bid)
        return out

    def plan(self, snaps: list[Snapshot], ts: float) -> list[Order]:
        """Orders to send now. Expects prices to be marked already."""
        self.risk.update(self.pf, ts)
        orders: list[Order] = []
        pending: dict[Market, float] = {}
        wanted: list[tuple[Decision, Snapshot]] = []
        for snap in snaps:
            holding = snap.symbol in self.pf.positions and not self.risk.is_dust(
                self.pf, snap.symbol)
            d = self.router.decide(snap, self.signals(snap), holding,
                                   self.pf.last_exit.get(snap.symbol))
            self.decisions[snap.symbol] = d
            if holding and self.risk.state.halted and snap.quote and snap.tradable:
                d.action = "exit"
                orders.append(self.exit_order(snap, "halt"))
            elif d.action == "exit":
                orders.append(self.exit_order(snap, "signal"))
            elif d.action == "enter":
                wanted.append((d, snap))
        # Strongest conviction gets first claim on the risk budget.
        wanted.sort(key=lambda w: -w[0].score)
        count = 0
        for d, snap in wanted:
            qty, stop, why = self.risk.size_entry(self.pf, snap, pending, count)
            if not qty:
                d.action = "hold"
                d.blocked.append(why)
                continue
            count += 1
            pending[snap.market] = pending.get(snap.market, 0.0) + qty * snap.quote.ask
            orders.append(Order(self.order_id(), snap.symbol, snap.market, Side.BUY, qty,
                                "signal", ts, snap.quote.ask, stop, d.agreeing))
        return orders
