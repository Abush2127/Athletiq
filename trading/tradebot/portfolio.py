"""Positions, cash and performance history. Changed only by fills."""

from __future__ import annotations

from dataclasses import asdict, dataclass, field

from .models import Fill, Market, Order, Side

MAX_CURVE = 40_000


@dataclass(slots=True)
class Position:
    symbol: str
    market: Market
    qty: float
    avg_cost: float  # per unit, including entry fees
    opened: float
    stop: float = 0.0
    stop_distance: float = 0.0
    high_water: float = 0.0
    engines: tuple[str, ...] = ()


@dataclass(slots=True)
class ClosedTrade:
    symbol: str
    opened: float
    closed: float
    qty: float
    entry: float
    exit: float
    pnl: float  # after fees
    reason: str
    engines: tuple[str, ...] = ()


@dataclass
class Portfolio:
    cash: dict[str, float]  # one pool per market, because they are separate accounts
    initial: float = 0.0
    symbols: list[str] = field(default_factory=list)  # benchmark basket
    positions: dict[str, Position] = field(default_factory=dict)
    marks: dict[str, float] = field(default_factory=dict)
    realized: float = 0.0
    fees: float = 0.0
    trades: list[ClosedTrade] = field(default_factory=list)
    fills: list[dict] = field(default_factory=list)
    curve: list[tuple[float, float, float]] = field(default_factory=list)  # ts, equity, benchmark
    bench_units: dict[str, float] = field(default_factory=dict)
    last_exit: dict[str, float] = field(default_factory=dict)

    def __post_init__(self) -> None:
        self.initial = self.initial or sum(self.cash.values())

    def mark(self, symbol: str, price: float) -> None:
        self.marks[symbol] = price
        if symbol in self.symbols and symbol not in self.bench_units:
            self.bench_units[symbol] = self.initial / len(self.symbols) / price

    def value(self, symbol: str) -> float:
        p = self.positions.get(symbol)
        return p.qty * self.marks.get(symbol, p.avg_cost) if p else 0.0

    def exposure(self, market: Market | None = None) -> float:
        return sum(self.value(s) for s, p in self.positions.items()
                   if market is None or p.market is market)

    @property
    def equity(self) -> float:
        return sum(self.cash.values()) + self.exposure()

    @property
    def unrealized(self) -> float:
        return sum(self.value(s) - p.qty * p.avg_cost for s, p in self.positions.items())

    @property
    def benchmark(self) -> float:
        """Equal-weight buy-and-hold of the whole universe, before costs."""
        if not self.symbols:
            return self.initial
        waiting = (len(self.symbols) - len(self.bench_units)) * self.initial / len(self.symbols)
        return waiting + sum(u * self.marks[s] for s, u in self.bench_units.items())

    def record(self, ts: float) -> None:
        self.curve.append((ts, self.equity, self.benchmark))
        if len(self.curve) > MAX_CURVE:  # halve the resolution of the older half
            half = MAX_CURVE // 2
            self.curve = self.curve[:half:2] + self.curve[half:]

    def apply(self, fill: Fill, order: Order) -> None:
        cash, pos = self.cash[fill.market.value], self.positions.get(fill.symbol)
        if fill.side is Side.BUY:
            received = fill.qty - fill.base_fee
            cost = fill.qty * fill.price + fill.fee
            if pos is None:
                pos = self.positions[fill.symbol] = Position(
                    fill.symbol, fill.market, 0.0, 0.0, fill.ts
                )
            pos.avg_cost = (pos.qty * pos.avg_cost + cost) / (pos.qty + received)
            pos.qty += received
            # Buys only ever happen from flat (or from unsellable dust), so this is a new entry.
            pos.opened, pos.engines = fill.ts, order.engines
            pos.stop_distance, pos.high_water = order.stop_distance, fill.price
            pos.stop = fill.price - order.stop_distance
            self.cash[fill.market.value] = cash - cost
        else:
            if pos is None or fill.qty > pos.qty * (1 + 1e-9):
                raise ValueError(f"sell of {fill.qty} {fill.symbol} exceeds the position")
            proceeds = fill.qty * fill.price - fill.fee
            pnl = proceeds - fill.qty * pos.avg_cost
            self.realized += pnl
            self.cash[fill.market.value] = cash + proceeds
            self.trades.append(ClosedTrade(
                fill.symbol, pos.opened, fill.ts, fill.qty, pos.avg_cost, fill.price, pnl,
                order.reason, pos.engines,
            ))
            pos.qty -= fill.qty
            self.last_exit[fill.symbol] = fill.ts
            if pos.qty <= 1e-12:
                del self.positions[fill.symbol]
        self.fees += fill.fee_value
        self.marks.setdefault(fill.symbol, fill.price)
        sign = 1 if fill.side is Side.BUY else -1
        self.fills.append({
            "ts": fill.ts, "symbol": fill.symbol, "side": fill.side.value, "qty": fill.qty,
            "price": fill.price, "fee": fill.fee_value, "venue": fill.venue,
            "reason": order.reason, "latency_ms": fill.latency_ms,
            "slippage_bps": sign * (fill.price / order.ref_price - 1) * 1e4,
        })

    def to_dict(self) -> dict:
        return asdict(self)

    @classmethod
    def from_dict(cls, raw: dict) -> Portfolio:
        raw = dict(raw)
        raw["positions"] = {
            s: Position(**{**p, "market": Market(p["market"]), "engines": tuple(p["engines"])})
            for s, p in raw["positions"].items()
        }
        raw["trades"] = [ClosedTrade(**{**t, "engines": tuple(t["engines"])})
                         for t in raw["trades"]]
        raw["curve"] = [tuple(c) for c in raw["curve"]]
        return cls(**raw)
