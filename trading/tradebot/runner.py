"""Runs the system continuously in paper, testnet or live mode."""

from __future__ import annotations

import time
from collections.abc import Callable
from pathlib import Path

from .config import Config
from .data.feed import FEED_ERRORS, Feed
from .engine import TradingEngine, new_order_id
from .execution import (
    Broker,
    ExecutionRouter,
    OrderRejected,
    OrderUnknown,
    order_from_dict,
    order_to_dict,
)
from .gate import Gate
from .models import Market, Order, Quote, Side
from .portfolio import Portfolio
from .report import build
from .risk import RiskManager, RiskState
from .store import RunLock, read_json, write_json


class RunnerError(Exception):
    pass


class Runner:
    def __init__(self, cfg: Config, mode: str, feed: Feed, brokers: dict[Market, Broker],
                 runs: Path, log: Callable[[str], None] = print):
        self.cfg, self.mode, self.feed, self.brokers, self.log = cfg, mode, feed, brokers, log
        self.folder, self.gate = runs / mode, Gate(cfg, runs)
        self.lock = RunLock(self.folder)
        self.external = mode in ("testnet", "live")
        saved = read_json(self.folder / "state.json")
        self._journal: dict | None = saved["journal"] if saved else None
        self._last_clean: float | None = None
        if saved:
            pf, risk = Portfolio.from_dict(saved["portfolio"]), RiskState(**saved["risk"])
            if orphans := set(pf.positions) - {s for s, _ in cfg.symbols()}:
                raise RunnerError(f"open positions are missing from the universe: {orphans}")
            if set(pf.cash) != set(cfg.starting_cash()):
                raise RunnerError(f"markets changed since the last run; move {self.folder} away")
        else:
            pf = Portfolio(self._starting_cash(), symbols=[s for s, _ in cfg.symbols()])
            risk = RiskState()
        self.risk = RiskManager(cfg, risk)
        self.engine = TradingEngine(cfg, pf, self.risk)
        self.executor = ExecutionRouter(cfg, brokers, pf, self._write_journal, self._problem)
        if self._journal:
            order = order_from_dict(self._journal)
            self.log(f"resolving order {order.id} left over from the last run")
            try:
                fill = self.executor.recover(order)
                self.log(f"  it {'filled' if fill else 'never executed'}")
            except OrderUnknown as exc:
                self._problem(time.time(), f"order {order.id} still unresolved: {exc}", True)
        self.save()

    @property
    def pf(self) -> Portfolio:
        return self.engine.pf

    def _starting_cash(self) -> dict[str, float]:
        cash = self.cfg.starting_cash()
        if self.external:  # never plan with more than the account holds
            for market, broker in self.brokers.items():
                if held := broker.balances():
                    cash[market.value] = min(cash[market.value], held["cash"])
        return cash

    def _write_journal(self, order: Order | None) -> None:
        self._journal = order_to_dict(order) if order else None
        self.save()

    def _problem(self, ts: float, message: str, unknown: bool) -> None:
        self.log(f"! {message}")
        self.risk.alert(ts, "warning", message)
        if unknown:
            self.risk.block_entries(ts, message)

    def save(self) -> None:
        write_json(self.folder / "state.json", {
            "portfolio": self.pf.to_dict(), "risk": self.risk.state.to_dict(),
            "journal": self._journal})

    def reconcile(self, ts: float) -> list[str]:
        """Our books must be covered by the account. The account may hold more: other assets,
        or positions opened by hand, which this system never touches."""
        if self.executor.unresolved:
            return ["an order is unresolved"]
        out = []
        for market, broker in self.brokers.items():
            held = broker.balances()
            if held is None:
                continue
            for symbol, p in self.pf.positions.items():
                if p.market is market and held[symbol] < p.qty * 0.999:
                    out.append(f"{symbol}: account holds {held[symbol]:g}, books say {p.qty:g}")
            if held["cash"] < self.pf.cash[market.value] * 0.995:
                out.append(f"{market.value} cash: account has {held['cash']:,.2f}, "
                           f"books say {self.pf.cash[market.value]:,.2f}")
        if out:
            self.risk.block_entries(ts, "books do not match the account: " + "; ".join(out))
        return out

    def cycle(self) -> list[str]:
        """One full pass. Returns the problems it met; an empty list is a clean cycle."""
        scan = self.feed.scan()
        problems = [f"{s}: {e}" for s, e in scan.errors.items()]
        for market in list(self.brokers):
            try:
                is_open = self.brokers[market].is_open()
            except FEED_ERRORS as exc:
                is_open = False
                problems.append(f"{market.value} market status: {exc}")
            for snap in scan.snapshots:
                if snap.market is market:
                    snap.tradable = snap.tradable and is_open
        ts = max((s.as_of for s in scan.snapshots), default=time.time())
        for snap in scan.snapshots:
            self.pf.mark(snap.symbol, snap.quote.mid)
        for symbol in self.pf.positions:
            if symbol in scan.errors:
                self.risk.alert(ts, "serious", f"{symbol} is held but has no data; its stop is "
                                               "not being watched")
        if self.external:
            try:
                problems += self.reconcile(ts)
            except FEED_ERRORS as exc:
                problems.append(f"account check failed: {exc}")
        quotes = {s.symbol: s.quote for s in scan.snapshots}
        before = (self.executor.stats.rejected, self.executor.stats.unknown)
        if scan.snapshots:
            for orders in (lambda: self.engine.stop_orders(scan.snapshots),
                           lambda: self.engine.plan(scan.snapshots, ts)):
                for fill in self.executor.execute(orders(), quotes):
                    self.log(f"  {fill.side.value} {fill.qty:g} {fill.symbol} @ {fill.price:,.4f}")
            self.pf.record(ts)
        if before != (self.executor.stats.rejected, self.executor.stats.unknown):
            problems.append("an order was rejected or left unresolved")
        self._credit_paper_time(clean=not problems)
        self.save()
        self.publish(scan.errors | {f"{s} ": w for s, w in scan.warnings.items()}, scan.seconds)
        return problems

    def _credit_paper_time(self, clean: bool) -> None:
        now = time.time()
        if clean and self._last_clean and self.mode == "paper":
            gap = now - self._last_clean
            if gap <= 3 * self.cfg.poll_seconds + 30:  # a longer gap means it was not running
                self.gate.record_paper(gap)
        self._last_clean = now if clean else None

    def publish(self, problems: dict[str, str], scan_seconds: float | None) -> None:
        write_json(self.folder / "dashboard.json", build(
            self.cfg, self.engine, self.executor, mode=self.mode, source=self.feed.source,
            problems=problems, scan_seconds=scan_seconds, gate=self.gate.checks()))

    def run(self, cycles: int | None = None, every: float | None = None) -> None:
        every = self.cfg.poll_seconds if every is None else every
        done = 0
        while cycles is None or done < cycles:
            started = time.monotonic()
            problems = self.cycle()
            done += 1
            self.log(f"[{time.strftime('%H:%M:%S')}] equity {self.pf.equity:,.2f}, "
                     f"{len(self.pf.positions)} positions"
                     + (f", {len(problems)} problem(s): {problems[0]}" if problems else ""))
            if cycles is None or done < cycles:
                time.sleep(max(0.0, every - (time.monotonic() - started)))


def probe(cfg: Config, broker: Broker, symbol: str, market: Market, quote: Quote) -> list[str]:
    """Buy and sell a small amount, and check the account moved exactly as our books say."""
    pf = Portfolio(cfg.starting_cash())
    executor = ExecutionRouter(cfg, {market: broker}, pf)
    before = broker.balances()

    def send(side: Side, qty: float) -> None:
        pf.apply(broker.submit(o := Order(new_order_id(), symbol, market, side, qty, "probe",
                                          time.time(), quote.mid), quote), o)

    try:
        send(Side.BUY, max(2 * cfg.risk.min_notional, 25.0) / quote.ask)
        send(Side.SELL, executor.pf.positions[symbol].qty)
    except (OrderRejected, OrderUnknown) as exc:
        return [f"{symbol} probe: {type(exc).__name__}: {exc}"]
    if before is not None:
        time.sleep(2)  # balances can trail the fill slightly
    after = broker.balances()
    if before is None or after is None:
        return []
    out, left = [], pf.positions[symbol].qty if symbol in pf.positions else 0.0
    if abs((after[symbol] - before[symbol]) - left) * quote.mid > 0.05:
        out.append(f"{symbol} probe: account units changed by {after[symbol] - before[symbol]:g}, "
                   f"books say {left:g}")
    moved = pf.cash[market.value] - cfg.starting_cash()[market.value]
    if abs((after["cash"] - before["cash"]) - moved) > 0.05:
        out.append(f"{symbol} probe: account cash changed by {after['cash'] - before['cash']:.4f}, "
                   f"books say {moved:.4f}")
    return out


def first_live_check(runner: Runner) -> list[str]:
    """Where no testnet exists, prove order handling once with a small real round trip."""
    done = runner.folder / "first_fill_check.json"
    markets = [m for m, b in runner.brokers.items() if not b.verified_by_testnet]
    if not markets or (read_json(done) or {}).get("key") == runner.gate.key:
        return []
    problems = []
    for market in markets:
        symbol = next(s for s, m in runner.cfg.symbols() if m is market)
        runner.log(f"first live start: buying and selling a small amount of {symbol} for real")
        quote = runner.feed.sources[market].quote(symbol)
        problems += probe(runner.cfg, runner.brokers[market], symbol, market, quote)
    if not problems:
        write_json(done, {"at": time.time(), "key": runner.gate.key})
    return problems


def run_testnet(runner: Runner, iterations: int, every: float) -> int:
    """Each iteration is a full trading cycle plus a round-trip probe order per market."""
    passed = 0
    for i in range(1, iterations + 1):
        problems = runner.cycle()
        skipped = []
        for market, broker in runner.brokers.items():
            symbol = next(s for s, m in runner.cfg.symbols() if m is market)
            try:
                if not broker.is_open():
                    skipped.append(market.value)
                    continue
                quote = runner.feed.sources[market].quote(symbol)
                problems += probe(runner.cfg, broker, symbol, market, quote)
                problems += runner.reconcile(time.time())
            except FEED_ERRORS as exc:
                problems.append(f"{symbol} probe: {exc}")
        if skipped and not problems:
            runner.log(f"iteration {i}: not counted, {', '.join(skipped)} market is closed")
        else:
            runner.gate.record_testnet(not problems, "; ".join(problems) or "ok")
            passed += not problems
            runner.log(f"iteration {i}: {'FAILED: ' + '; '.join(problems) if problems else 'ok'}")
        if i < iterations:
            time.sleep(every)
    return passed
