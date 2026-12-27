"""Central order execution: one path for backtest, paper, testnet and live."""

from __future__ import annotations

from abc import ABC, abstractmethod
from collections.abc import Callable
from dataclasses import asdict, dataclass

from .config import Config
from .models import Fill, Market, Order, Quote, Side
from .portfolio import Portfolio


class OrderRejected(Exception):
    """The order definitely did not execute."""


class OrderUnknown(Exception):
    """We cannot tell whether the order executed. Needs reconciliation, never a blind retry."""


class Broker(ABC):
    name: str
    dry_run = False  # orders are only checked by the exchange; fills are simulated
    verified_by_testnet = True  # False: no testnet, so the first real fill is the first test

    @abstractmethod
    def submit(self, order: Order, quote: Quote) -> Fill:
        """Execute at market. Raises OrderRejected or OrderUnknown."""

    def lookup(self, order: Order) -> Fill | None:
        """Outcome of an earlier submit, or None if it never executed."""
        return None

    def balances(self) -> dict[str, float] | None:
        """Units held per symbol, or None if there is no external account to check."""
        return None

    def is_open(self) -> bool:
        return True


class PaperBroker(Broker):
    """Fills at the quoted price made worse by slippage, plus fees. No market impact."""

    def __init__(self, cfg: Config, name: str = "paper"):
        self.cfg, self.name = cfg, name

    def submit(self, order: Order, quote: Quote) -> Fill:
        slip = self.cfg.costs.slippage_bps(order.market) / 1e4
        buying = order.side is Side.BUY
        price = quote.ask * (1 + slip) if buying else quote.bid * (1 - slip)
        fee = order.qty * price * self.cfg.fee_bps(order.market) / 1e4
        return Fill(order.id, order.symbol, order.market, order.side, order.qty, price,
                    quote.ts, self.name, fee)


@dataclass
class ExecutionStats:
    submitted: int = 0
    filled: int = 0
    rejected: int = 0
    unknown: int = 0


class ExecutionRouter:
    """Sends each order to its market's broker and applies the result to the portfolio.

    `journal` is called with the order before it is sent and with None once its outcome has
    been applied, so a crash in between can be resolved on restart with `recover`.
    """

    def __init__(
        self, cfg: Config, brokers: dict[Market, Broker], portfolio: Portfolio,
        journal: Callable[[Order | None], None] = lambda order: None,
        on_problem: Callable[[float, str, bool], None] = lambda ts, message, unknown: None,
    ):
        self.cfg, self.brokers, self.pf = cfg, brokers, portfolio
        self.journal, self.on_problem = journal, on_problem
        self.stats = ExecutionStats()
        self.unresolved: Order | None = None

    def _fit(self, order: Order, quote: Quote) -> float:
        """Clip to what the account can actually do at the current price."""
        if order.side is Side.SELL:
            pos = self.pf.positions.get(order.symbol)
            return min(order.qty, pos.qty) if pos else 0.0
        c = self.cfg.costs
        unit = quote.ask * (1 + c.slippage_bps(order.market) / 1e4) * (
            1 + self.cfg.fee_bps(order.market) / 1e4)
        return min(order.qty, max(0.0, self.pf.cash[order.market.value]) / unit)

    def execute(self, orders: list[Order], quotes: dict[str, Quote]) -> list[Fill]:
        fills = []
        if self.unresolved:  # never trade on top of a position we are unsure about
            try:
                self.recover(self.unresolved)
            except OrderUnknown:
                return fills
        for order in sorted(orders, key=lambda o: o.side is Side.BUY):  # sells free up cash first
            quote = quotes[order.symbol]
            order.qty = self._fit(order, quote)
            if order.qty * quote.mid < self.cfg.risk.min_notional:
                continue
            self.stats.submitted += 1
            self.journal(order)
            try:
                fill = self.brokers[order.market].submit(order, quote)
            except OrderRejected as exc:
                self.stats.rejected += 1
                self.on_problem(quote.ts, f"{order.side.value} {order.symbol} rejected: {exc}",
                                False)
                self.journal(None)
                continue
            except OrderUnknown as exc:
                # Leave it journaled. Nothing else may be sent until it is resolved.
                self.unresolved = order
                self.stats.unknown += 1
                self.on_problem(quote.ts, f"{order.side.value} {order.symbol} outcome unknown: "
                                          f"{exc}", True)
                break
            self.pf.apply(fill, order)
            self.stats.filled += 1
            self.journal(None)
            fills.append(fill)
        return fills

    def recover(self, order: Order) -> Fill | None:
        """Resolve an order left in the journal. Raises OrderUnknown if still unresolved."""
        self.unresolved = order
        fill = self.brokers[order.market].lookup(order)
        if fill:
            self.pf.apply(fill, order)
            self.stats.filled += 1
        self.unresolved = None
        self.journal(None)
        return fill


def order_to_dict(order: Order) -> dict:
    return asdict(order)


def order_from_dict(raw: dict) -> Order:
    return Order(**{**raw, "market": Market(raw["market"]), "side": Side(raw["side"]),
                    "engines": tuple(raw["engines"])})
