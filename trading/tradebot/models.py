"""Data types shared by every module. All timestamps are UTC epoch seconds."""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import StrEnum

INTERVAL_SECONDS = {"1m": 60, "5m": 300, "15m": 900, "1h": 3600, "1d": 86400}


class Market(StrEnum):
    CRYPTO = "crypto"
    STOCK = "stock"


class Side(StrEnum):
    BUY = "buy"
    SELL = "sell"


@dataclass(frozen=True, slots=True)
class Bar:
    ts: float  # when the bar CLOSED, i.e. the first moment its contents are known
    open: float
    high: float
    low: float
    close: float
    volume: float
    taker_buy: float | None = None  # volume bought by aggressors; None if the venue omits it


@dataclass(frozen=True, slots=True)
class Trade:
    ts: float
    price: float
    qty: float
    side: int  # +1 buyer was the aggressor, -1 seller was, 0 unknown


@dataclass(frozen=True, slots=True)
class Quote:
    venue: str
    bid: float
    ask: float
    ts: float

    @property
    def mid(self) -> float:
        return (self.bid + self.ask) / 2

    @property
    def spread_bps(self) -> float:
        return (self.ask - self.bid) / self.mid * 1e4


@dataclass(slots=True)
class Snapshot:
    """Everything known about one symbol at `as_of`; the only input engines receive."""

    symbol: str
    market: Market
    as_of: float
    bars: list[Bar]  # closed bars only, oldest first
    quote: Quote | None = None  # on the venue we execute on
    venue_quotes: dict[str, Quote] = field(default_factory=dict)
    trades: list[Trade] = field(default_factory=list)
    tradable: bool = True  # False while the exchange is closed


@dataclass(frozen=True, slots=True)
class Signal:
    """Standard output of every engine."""

    engine: str
    symbol: str
    ts: float
    score: float  # -1 (bearish) .. +1 (bullish)
    confidence: float  # 0 .. 1
    reason: str
    meta: dict = field(default_factory=dict)

    def __post_init__(self) -> None:
        if not (-1 <= self.score <= 1 and 0 <= self.confidence <= 1):
            raise ValueError(f"{self.engine}: score/confidence out of range: {self}")


@dataclass(slots=True)
class Order:
    id: str
    symbol: str
    market: Market
    side: Side
    qty: float
    reason: str
    created: float
    ref_price: float
    stop_distance: float = 0.0
    engines: tuple[str, ...] = ()


@dataclass(frozen=True, slots=True)
class Fill:
    order_id: str
    symbol: str
    market: Market
    side: Side
    qty: float
    price: float
    ts: float
    venue: str
    fee: float = 0.0  # charged in quote currency
    base_fee: float = 0.0  # charged by withholding some of the asset bought
    latency_ms: float | None = None  # None when simulated

    @property
    def fee_value(self) -> float:
        return self.fee + self.base_fee * self.price
