"""The five signal engines. The sixth module, the router, is tradebot/router.py."""

from __future__ import annotations

from ..config import ENGINE_NAMES, Config
from .arbitrage import ArbitrageEngine
from .base import SignalEngine
from .momentum import MomentumEngine
from .order_flow import OrderFlowEngine
from .volatility import VolatilityEngine
from .whale import WhaleEngine

_CLASSES = {
    c.name: c
    for c in (OrderFlowEngine, MomentumEngine, VolatilityEngine, WhaleEngine, ArbitrageEngine)
}


def build_engines(cfg: Config) -> list[SignalEngine]:
    return [_CLASSES[n](cfg) for n in ENGINE_NAMES if getattr(cfg.engines, n).enabled]
