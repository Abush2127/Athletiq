"""Position sizing, exposure limits, stops and portfolio-wide halts."""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from datetime import UTC, datetime

from .config import Config
from .indicators import atr
from .models import Market, Snapshot
from .portfolio import Portfolio, Position


@dataclass
class RiskState:
    peak: float = 0.0
    day: str = ""
    day_start: float = 0.0
    halted: str = ""  # latched reason; positions are closed and nothing opens until reset
    entries_blocked: str = ""  # latched reason; positions are still managed
    daily_blocked: bool = False
    alerts: list[dict] = field(default_factory=list)
    alerted: list[float] = field(default_factory=list)

    def to_dict(self) -> dict:
        return asdict(self)


class RiskManager:
    def __init__(self, cfg: Config, state: RiskState | None = None):
        self.cfg, self.state = cfg, state or RiskState()

    def alert(self, ts: float, level: str, message: str) -> None:
        self.state.alerts.append({"ts": ts, "level": level, "message": message})
        del self.state.alerts[:-200]

    def update(self, pf: Portfolio, ts: float) -> None:
        """Call after marking prices, before planning trades."""
        s, r, equity = self.state, self.cfg.risk, pf.equity
        day = datetime.fromtimestamp(ts, UTC).date().isoformat()
        if day != s.day:
            # Yesterday's last recorded equity, so an overnight gap counts against today.
            s.day, s.day_start = day, pf.curve[-1][1] if pf.curve else equity
            s.daily_blocked = False
        if equity >= s.peak:
            s.peak, s.alerted = equity, []
        drawdown = 1 - equity / s.peak
        for level in r.drawdown_alerts:
            if drawdown >= level and level not in s.alerted:
                s.alerted.append(level)
                self.alert(ts, "warning", f"drawdown {drawdown:.1%} passed the {level:.0%} alert")
        if drawdown >= r.max_drawdown and not s.halted:
            s.halted = f"max drawdown: {drawdown:.1%}"
            self.alert(ts, "critical", f"HALTED, closing all positions. {s.halted}")
        loss = 1 - equity / s.day_start
        if loss >= r.daily_loss_limit and not s.daily_blocked:
            s.daily_blocked = True
            self.alert(ts, "serious", f"daily loss {loss:.1%}: no new entries until tomorrow (UTC)")

    def block_entries(self, ts: float, reason: str) -> None:
        if not self.state.entries_blocked:
            self.state.entries_blocked = reason
            self.alert(ts, "critical", f"new entries blocked: {reason}")

    @property
    def entry_block(self) -> str:
        s = self.state
        return s.halted or s.entries_blocked or ("daily loss limit" if s.daily_blocked else "")

    def is_dust(self, pf: Portfolio, symbol: str) -> bool:
        """Too small for an exchange to accept as an order, so treated as flat."""
        return pf.value(symbol) < self.cfg.risk.min_notional

    def size_entry(
        self, pf: Portfolio, snap: Snapshot, pending: dict[Market, float], pending_count: int
    ) -> tuple[float, float, str]:
        """Return (qty, stop_distance, reason_if_zero). `pending` is notional already planned."""
        r = self.cfg.risk
        if block := self.entry_block:
            return 0.0, 0.0, block
        held = sum(not self.is_dust(pf, s) for s in pf.positions)
        if held + pending_count >= r.max_positions:
            return 0.0, 0.0, "max positions"
        price, equity = snap.quote.ask, pf.equity
        stop = atr(snap.bars) * r.atr_stop_mult
        if not 0 < stop < price / 2:
            return 0.0, 0.0, "no usable stop distance"
        market_cap = getattr(r, f"max_{snap.market.value}_exposure")
        costs = self.cfg.costs
        friction = 1 + (self.cfg.fee_bps(snap.market) + 2 * costs.slippage_bps(snap.market)) / 1e4
        planned = pending.get(snap.market, 0.0)
        limits = {
            "risk per trade": equity * r.risk_per_trade / stop * price,
            "max position": equity * r.max_position_pct,
            f"{snap.market.value} exposure":
                equity * market_cap - pf.exposure(snap.market) - planned,
            "gross exposure":
                equity * r.max_gross_exposure - pf.exposure() - sum(pending.values()),
            "cash": (pf.cash[snap.market.value] - planned) / friction,
        }
        binding = min(limits, key=limits.get)
        if limits[binding] < r.min_notional:
            return 0.0, 0.0, f"{binding} limit"
        return limits[binding] / price, stop, ""

    def trail(self, pos: Position, high: float) -> None:
        pos.high_water = max(pos.high_water, high)
        if self.cfg.risk.trailing_stop:
            pos.stop = max(pos.stop, pos.high_water - pos.stop_distance)
