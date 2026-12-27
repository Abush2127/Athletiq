"""The interlock in front of real money.

Evidence is tied to a hash of the config and of the source code, so changing either one
means validating again. This guards against mistakes, not against someone editing the file.
"""

from __future__ import annotations

import hashlib
import os
import time
from pathlib import Path

from .config import Config
from .store import read_json, write_json

# A long backtest can hide that a strategy has stopped working, so its latest part must pass too.
RECENT_DAYS = 730
MAX_HISTORY_AGE_DAYS = 14
CONFIRM_VAR = "TRADEBOT_LIVE_CONFIRM"
CONFIRM_PHRASE = "I UNDERSTAND THIS TRADES REAL MONEY"


def code_fingerprint() -> str:
    root, digest = Path(__file__).parent, hashlib.sha256()
    for path in sorted(root.rglob("*.py")):
        digest.update(path.relative_to(root).as_posix().encode() + path.read_bytes())
    return digest.hexdigest()[:16]


def recent_return(curve: list) -> float:
    """Return over the last RECENT_DAYS of (ts, equity, ...) points."""
    since = curve[-1][0] - RECENT_DAYS * 86400
    start = next(p for p in curve if p[0] >= since)
    return curve[-1][1] / start[1] - 1


class Gate:
    def __init__(self, cfg: Config, runs: Path):
        self.cfg, self.path = cfg, runs / "validation.json"
        self.key = f"{cfg.fingerprint()}-{code_fingerprint()}"

    def evidence(self) -> dict:
        data = read_json(self.path)
        if not data or data["key"] != self.key:
            return {"key": self.key, "backtest": None, "testnet": [], "paper_seconds": 0.0}
        return data

    def _save(self, data: dict) -> None:
        write_json(self.path, data)

    def record_backtest(self, summary: dict, sources: list[str], curve: list) -> None:
        self._save(self.evidence() | {"backtest": {
            "at": time.time(), "sources": sources, "trades": summary["trades"],
            "return": summary["total_return"], "recent_return": recent_return(curve),
            "history_end": curve[-1][0], "max_drawdown": summary["max_drawdown"]}})

    def record_testnet(self, ok: bool, detail: str) -> None:
        data = self.evidence()
        data["testnet"].append({"at": time.time(), "ok": ok, "detail": detail})
        self._save(data)

    def record_paper(self, seconds: float) -> None:
        data = self.evidence()
        data["paper_seconds"] += seconds
        self._save(data)

    def checks(self) -> list[dict]:
        g, e = self.cfg.gate, self.evidence()
        out = []

        def check(name: str, ok: bool, detail: str) -> None:
            out.append({"name": name, "ok": ok, "detail": detail})

        bt = e["backtest"]
        if not bt:
            check("Backtest on real history", False, "not run for this config and code")
        else:
            real = not {"synthetic", "unknown csv"} & set(bt["sources"])
            age = (time.time() - bt["history_end"]) / 86400
            ok = (real and age <= MAX_HISTORY_AGE_DAYS
                  and bt["recent_return"] > g.min_backtest_return
                  and bt["trades"] >= g.min_backtest_trades
                  and bt["return"] > g.min_backtest_return
                  and bt["max_drawdown"] <= g.max_backtest_drawdown)
            check("Backtest on real history", ok,
                  f"{', '.join(bt['sources'])}: {bt['trades']} trades, {bt['return']:+.1%} return "
                  f"({bt['recent_return']:+.1%} in the last {RECENT_DAYS} days, "
                  f"data {age:.0f} days old), "
                  f"{bt['max_drawdown']:.1%} max drawdown")
        streak = 0
        for it in reversed(e["testnet"]):
            if not it["ok"]:
                break
            streak += 1
        label = ("Testnet iterations" if self.cfg.crypto_exchange == "binance"
                 or not self.cfg.universe.crypto else "Exchange order-check iterations")
        check(label, streak >= g.min_testnet_iterations,
              f"{streak} of {g.min_testnet_iterations} consecutive passes")
        hours = e["paper_seconds"] / 3600
        check("Paper trading on live data", hours >= g.min_paper_hours,
              f"{hours:.1f} of {g.min_paper_hours:.0f} error-free hours")
        return out

    def live_blockers(self) -> list[str]:
        out = [f"{c['name']}: {c['detail']}" for c in self.checks() if not c["ok"]]
        if os.environ.get(CONFIRM_VAR) != CONFIRM_PHRASE:
            out.append(f'Confirmation: set {CONFIRM_VAR}="{CONFIRM_PHRASE}"')
        return out
