"""Module six: turns the engines' signals into one decision per symbol."""

from __future__ import annotations

from dataclasses import dataclass, field

from .config import Config
from .indicators import vol_ratio
from .models import Signal, Snapshot


@dataclass(slots=True)
class Decision:
    symbol: str
    ts: float
    action: str  # "enter", "exit" or "hold"
    score: float
    agreeing: tuple[str, ...] = ()
    blocked: list[str] = field(default_factory=list)
    signals: list[Signal] = field(default_factory=list)


class SignalRouter:
    def __init__(self, cfg: Config):
        self.cfg = cfg

    def score(self, signals: list[Signal]) -> float:
        """Average score weighted by engine weight x confidence, over engines that voted."""
        weights = [getattr(self.cfg.engines, s.engine).weight * s.confidence for s in signals]
        total = sum(weights)
        if not total:
            return 0.0
        return sum(w * s.score for w, s in zip(weights, signals, strict=True)) / total

    def conditions(self, snap: Snapshot) -> list[str]:
        """Reasons not to trade this symbol at all right now."""
        out = []
        if not snap.tradable:
            out.append("market closed")
        if not snap.bars or snap.as_of - snap.bars[-1].ts > 2 * self.cfg.interval_seconds:
            out.append("stale data")
        if snap.quote is None:
            out.append("no quote")
        return out

    def entry_conditions(self, snap: Snapshot) -> list[str]:
        """Reasons not to OPEN. These never stop a position from being closed."""
        rt, out = self.cfg.router, []
        if snap.quote and snap.quote.spread_bps > rt.max_spread_bps:
            out.append(f"spread {snap.quote.spread_bps:.0f} bps")
        ratio = vol_ratio([b.close for b in snap.bars])
        if ratio > rt.max_vol_ratio:
            out.append(f"volatility {ratio:.1f}x normal")
        return out

    def decide(
        self, snap: Snapshot, signals: list[Signal], holding: bool, last_exit: float | None
    ) -> Decision:
        rt = self.cfg.router
        score = self.score(signals)
        agreeing = tuple(s.engine for s in signals if s.score > 0.1 and s.confidence > 0.1)
        d = Decision(snap.symbol, snap.as_of, "hold", score, agreeing, signals=signals)
        if holding and score <= rt.exit_threshold:
            d.blocked = self.conditions(snap)
            d.action = "hold" if d.blocked else "exit"
        elif not holding and score >= rt.entry_threshold:
            d.blocked = self.conditions(snap) + self.entry_conditions(snap)
            if len(agreeing) < rt.min_agreeing:
                d.blocked.append(f"only {len(agreeing)} engine(s) agree")
            wait = rt.cooldown_bars * self.cfg.interval_seconds
            if last_exit is not None and snap.as_of - last_exit < wait:
                d.blocked.append("cooldown")
            d.action = "hold" if d.blocked else "enter"
        return d
