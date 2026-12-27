"""Typed configuration. Unknown keys and unsafe values are errors, not warnings."""

from __future__ import annotations

import hashlib
import json
import tomllib
from dataclasses import asdict, dataclass, field, fields, is_dataclass
from pathlib import Path
from typing import get_type_hints

from .models import INTERVAL_SECONDS, Market

ENGINE_NAMES = ("order_flow", "momentum", "volatility", "whale", "arbitrage")
CRYPTO_EXCHANGES = ("coinbase", "kraken", "binance")
MIN_TESTNET_ITERATIONS = 10


class ConfigError(ValueError):
    pass


@dataclass
class Capital:
    crypto: float = 50_000.0
    stock: float = 50_000.0


@dataclass
class Universe:
    crypto: list[str] = field(default_factory=lambda: ["BTC/USD", "ETH/USD", "SOL/USD"])
    stock: list[str] = field(default_factory=lambda: ["SPY", "AAPL", "MSFT", "NVDA"])


@dataclass
class EngineSettings:
    enabled: bool = True
    weight: float = 1.0


@dataclass
class Engines:
    order_flow: EngineSettings = field(default_factory=EngineSettings)
    momentum: EngineSettings = field(default_factory=EngineSettings)
    volatility: EngineSettings = field(default_factory=lambda: EngineSettings(weight=0.7))
    whale: EngineSettings = field(default_factory=lambda: EngineSettings(weight=0.8))
    arbitrage: EngineSettings = field(default_factory=lambda: EngineSettings(weight=0.5))


@dataclass
class Router:
    entry_threshold: float = 0.35
    exit_threshold: float = -0.15
    min_agreeing: int = 2
    max_spread_bps: float = 25.0
    max_vol_ratio: float = 3.0
    cooldown_bars: int = 4


@dataclass
class Risk:
    risk_per_trade: float = 0.005
    atr_stop_mult: float = 2.5
    trailing_stop: bool = True
    max_position_pct: float = 0.10
    max_crypto_exposure: float = 0.40
    max_stock_exposure: float = 0.50
    max_gross_exposure: float = 0.80
    max_positions: int = 6
    min_notional: float = 15.0
    daily_loss_limit: float = 0.03
    drawdown_alerts: list[float] = field(default_factory=lambda: [0.05, 0.10])
    max_drawdown: float = 0.15


@dataclass
class Costs:
    stock_fee_bps: float = 0.0
    crypto_slippage_bps: float = 5.0
    stock_slippage_bps: float = 3.0
    venue_fee_bps: dict[str, float] = field(
        default_factory=lambda: {"binance": 10.0, "coinbase": 120.0, "kraken": 40.0}
    )

    def slippage_bps(self, market: Market) -> float:
        return self.crypto_slippage_bps if market is Market.CRYPTO else self.stock_slippage_bps


@dataclass
class Data:
    binance_url: str = "https://api.binance.com"
    alpaca_feed: str = "iex"
    venues: list[str] = field(default_factory=lambda: ["coinbase", "kraken"])
    whale_min_notional_crypto: float = 100_000.0
    whale_min_notional_stock: float = 200_000.0
    whale_window_seconds: int = 3600


@dataclass
class Gate:
    min_testnet_iterations: int = MIN_TESTNET_ITERATIONS
    min_paper_hours: float = 72.0
    min_backtest_trades: int = 30
    min_backtest_return: float = 0.0
    max_backtest_drawdown: float = 0.15


@dataclass
class Config:
    crypto_exchange: str = "kraken"
    interval: str = "1h"
    lookback: int = 120
    poll_seconds: float = 60
    capital: Capital = field(default_factory=Capital)
    universe: Universe = field(default_factory=Universe)
    engines: Engines = field(default_factory=Engines)
    router: Router = field(default_factory=Router)
    risk: Risk = field(default_factory=Risk)
    costs: Costs = field(default_factory=Costs)
    data: Data = field(default_factory=Data)
    gate: Gate = field(default_factory=Gate)

    @property
    def interval_seconds(self) -> int:
        return INTERVAL_SECONDS[self.interval]

    def fee_bps(self, market: Market) -> float:
        """Taker fee where the order would be sent."""
        if market is Market.CRYPTO:
            return self.costs.venue_fee_bps[self.crypto_exchange]
        return self.costs.stock_fee_bps

    def starting_cash(self) -> dict[str, float]:
        return {m.value: getattr(self.capital, m.value) for m in self.markets()}

    def symbols(self) -> list[tuple[str, Market]]:
        return [(s, Market.CRYPTO) for s in self.universe.crypto] + [
            (s, Market.STOCK) for s in self.universe.stock
        ]

    def markets(self) -> list[Market]:
        return list(dict.fromkeys(m for _, m in self.symbols()))

    def fingerprint(self) -> str:
        return hashlib.sha256(json.dumps(asdict(self), sort_keys=True).encode()).hexdigest()[:16]

    def validate(self) -> Config:
        def need(ok: bool, message: str) -> None:
            if not ok:
                raise ConfigError(message)

        r, rt, g = self.risk, self.router, self.gate
        need(self.interval in INTERVAL_SECONDS, f"interval must be one of {list(INTERVAL_SECONDS)}")
        need(60 <= self.lookback <= 1000, "lookback must be 60..1000 bars")
        need(self.poll_seconds >= 5, "poll_seconds must be at least 5")
        need(bool(self.symbols()), "universe is empty")
        need(len(set(self.symbols())) == len(self.symbols()), "universe has duplicate symbols")
        need(all("/" in s for s in self.universe.crypto), "crypto symbols look like BTC/USD")
        quotes = {s.split("/")[1] for s in self.universe.crypto}
        need(len(quotes) <= 1, "all crypto symbols must share one quote currency")
        need(self.capital.crypto >= 0 and self.capital.stock >= 0, "capital cannot be negative")
        for market in self.markets():
            need(getattr(self.capital, market.value) > 0, f"capital.{market.value} must be > 0")
        need(any(getattr(self.engines, n).enabled for n in ENGINE_NAMES), "no engine is enabled")
        need(all(getattr(self.engines, n).weight > 0 for n in ENGINE_NAMES), "weights must be > 0")
        need(0 < rt.entry_threshold <= 1, "router.entry_threshold must be in (0, 1]")
        need(-1 <= rt.exit_threshold < rt.entry_threshold, "exit_threshold must be below entry")
        need(rt.min_agreeing >= 1 and rt.cooldown_bars >= 0, "bad router.min_agreeing/cooldown")
        need(0 < r.risk_per_trade <= 0.05, "risk.risk_per_trade must be in (0, 0.05]")
        need(r.atr_stop_mult > 0, "risk.atr_stop_mult must be > 0 (stops cannot be disabled)")
        for name in ("max_position_pct", "max_crypto_exposure", "max_stock_exposure",
                     "max_gross_exposure"):
            need(0 < getattr(r, name) <= 1, f"risk.{name} must be in (0, 1] (no leverage)")
        need(0 < r.daily_loss_limit < 1 and 0 < r.max_drawdown < 1, "loss limits must be in (0,1)")
        need(all(0 < a < r.max_drawdown for a in r.drawdown_alerts),
             "drawdown_alerts must be below max_drawdown")
        need(r.max_positions >= 1 and r.min_notional > 0, "bad max_positions/min_notional")
        costs = [self.costs.stock_fee_bps,
                 self.costs.crypto_slippage_bps, self.costs.stock_slippage_bps,
                 *self.costs.venue_fee_bps.values()]
        need(all(0 <= c < 1000 for c in costs), "costs must be 0..1000 bps")
        need(self.crypto_exchange in CRYPTO_EXCHANGES,
             f"crypto_exchange must be one of {list(CRYPTO_EXCHANGES)}")
        uses = {self.crypto_exchange, *self.data.venues}
        need("USD" not in quotes or "binance" not in uses,
             "Binance has no USD pairs; use USDT pairs or remove it")
        need(self.crypto_exchange != "kraken" or self.lookback <= 700,
             "Kraken serves at most 720 bars, so lookback must be 700 or less")
        need(self.data.alpaca_feed in ("iex", "sip"), "data.alpaca_feed must be iex or sip")
        need(set(self.data.venues) <= set(CRYPTO_EXCHANGES), "unknown venue")
        need(uses <= set(self.costs.venue_fee_bps), "venue without a fee")
        need(g.min_testnet_iterations >= MIN_TESTNET_ITERATIONS,
             f"gate.min_testnet_iterations cannot go below {MIN_TESTNET_ITERATIONS}")
        need(g.min_paper_hours > 0 and g.min_backtest_trades > 0, "gate minimums must be > 0")
        return self


def _build(cls, raw: dict, path: str):
    if not isinstance(raw, dict):
        raise ConfigError(f"[{path}] must be a table")
    hints = get_type_hints(cls)
    known = {f.name for f in fields(cls)}
    if unknown := set(raw) - known:
        raise ConfigError(f"unknown setting(s) in [{path or 'top level'}]: {sorted(unknown)}")
    kwargs = {}
    for name, value in raw.items():
        hint = hints[name]
        where = f"{path}.{name}".lstrip(".")
        if is_dataclass(hint):
            # Start from the parent's default so an omitted weight keeps its engine's default.
            base = asdict(getattr(cls(), name))
            _build(hint, value, where)
            kwargs[name] = _build(hint, {**base, **value}, where)
            continue
        if hint is float and type(value) is int:
            value = float(value)
        if hint in (int, float, bool, str) and type(value) is not hint:
            raise ConfigError(f"{where} must be {hint.__name__}, got {value!r}")
        kwargs[name] = value
    return cls(**kwargs)


def load_config(path: str | Path | None = None) -> Config:
    if path is None:
        return Config().validate()
    try:
        raw = tomllib.loads(Path(path).read_text())
    except (OSError, tomllib.TOMLDecodeError) as exc:
        raise ConfigError(f"cannot read config {path}: {exc}") from exc
    return _build(Config, raw, "").validate()
