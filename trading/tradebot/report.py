"""Builds the JSON document that the dashboard shows."""

from __future__ import annotations

import time
from dataclasses import asdict

from .analytics import summarize
from .config import ENGINE_NAMES, Config
from .engine import TradingEngine
from .execution import ExecutionRouter

MAX_POINTS = 800


def thin(curve: list, limit: int = MAX_POINTS) -> list:
    if len(curve) <= limit:
        return curve
    step = (len(curve) - 1) / (limit - 1)
    return [curve[round(i * step)] for i in range(limit)]


def percentile(values: list[float], q: float) -> float | None:
    return sorted(values)[min(len(values) - 1, int(q * len(values)))] if values else None


def mean(values: list[float]) -> float | None:
    return sum(values) / len(values) if values else None


def build(
    cfg: Config, engine: TradingEngine, executor: ExecutionRouter, *, mode: str, source: str,
    problems: dict[str, str] | None = None, scan_seconds: float | None = None,
    gate: list[dict] | None = None,
) -> dict:
    pf, risk = engine.pf, engine.risk
    state, problems = risk.state, problems or {}
    latencies = [f["latency_ms"] for f in pf.fills if f["latency_ms"] is not None]
    signals = {s: {x.engine: x for x in d.signals} for s, d in engine.decisions.items()}
    coverage = []
    for symbol, market in cfg.symbols():
        d = engine.decisions.get(symbol)
        coverage.append({
            "symbol": symbol, "market": market.value, "price": pf.marks.get(symbol),
            "score": d.score if d else None, "action": d.action if d else None,
            "blocked": d.blocked if d else [], "problem": problems.get(symbol),
            "signals": {n: {"score": s.score, "confidence": s.confidence, "reason": s.reason}
                        for n, s in signals.get(symbol, {}).items()},
        })
    engines = []
    for name in ENGINE_NAMES:
        settings = getattr(cfg.engines, name)
        votes = [s[name] for s in signals.values() if name in s]
        engines.append({
            "name": name, "enabled": settings.enabled, "weight": settings.weight,
            "reporting": len(votes), "signals": engine.signal_counts.get(name, 0),
            "bullish": sum(v.score > 0.1 for v in votes),
            "bearish": sum(v.score < -0.1 for v in votes),
        })
    equity = pf.equity
    return {
        "mode": mode, "source": source, "updated": time.time(), "interval": cfg.interval,
        "as_of": pf.curve[-1][0] if pf.curve else None,
        "initial": pf.initial, "equity": equity, "cash": sum(pf.cash.values()),
        "summary": summarize(pf),
        "session": {"day": state.day, "pnl": equity - state.day_start if state.day else 0.0,
                    "pct": equity / state.day_start - 1 if state.day else 0.0},
        "curve": thin(pf.curve), "engines": engines, "coverage": coverage,
        "positions": [{
            "symbol": p.symbol, "qty": p.qty, "avg_cost": p.avg_cost,
            "price": pf.marks.get(p.symbol), "value": pf.value(p.symbol), "stop": p.stop,
            "pnl": pf.value(p.symbol) - p.qty * p.avg_cost} for p in pf.positions.values()],
        "fills": pf.fills[-25:][::-1],
        "execution": {
            **asdict(executor.stats), "latency_avg_ms": mean(latencies),
            "latency_p95_ms": percentile(latencies, 0.95), "scan_seconds": scan_seconds,
            "slippage_bps": mean([f["slippage_bps"] for f in pf.fills]), "fees": pf.fees},
        "risk": {
            "drawdown": 1 - equity / state.peak if state.peak else 0.0,
            "gross_exposure": pf.exposure() / equity if equity > 0 else 0.0,
            "daily_loss": max(0.0, 1 - equity / state.day_start) if state.day else 0.0,
            "limits": asdict(cfg.risk), "block": risk.entry_block, "halted": state.halted,
            "alerts": state.alerts[-20:][::-1]},
        "gate": gate,
    }
