from __future__ import annotations

import argparse
import sys
import threading
import time
from pathlib import Path

from .backtest import run_backtest
from .brokers import MissingCredentials, build_brokers
from .config import Config, ConfigError, load_config
from .data.feed import FEED_ERRORS, LiveFeed
from .data.history import download, load
from .data.synthetic import SyntheticFeed, generate
from .gate import Gate
from .report import build
from .runner import Runner, RunnerError, first_live_check, run_testnet
from .server import make_server
from .store import AlreadyRunning, RunLock, read_json, write_json

SYNTHETIC_NOTE = ("Synthetic random prices: this shows the software runs, "
                  "not that the strategy makes money.")


def pct(x: float | None) -> str:
    return "n/a" if x is None else f"{x:+.2%}"


def num(x: float | None) -> str:
    return "n/a" if x is None else f"{x:.2f}"


def cmd_backtest(cfg: Config, args) -> int:
    histories = generate(cfg, args.days, args.seed) if args.synthetic else load(cfg, args.data)
    result, gate = run_backtest(cfg, histories), Gate(cfg, args.runs)
    s = result.summary
    if not result.synthetic:
        gate.record_backtest(s, result.sources, result.portfolio.curve)
    write_json(args.runs / "backtest" / "dashboard.json", build(
        cfg, result.engine, result.executor, mode="backtest", source=", ".join(result.sources),
        gate=gate.checks()))
    print(f"Source         {', '.join(result.sources)}, {s['days']:.0f} days")
    print(f"Return         {pct(s['total_return'])}   (buy and hold {pct(s['benchmark_return'])})")
    print(f"Max drawdown   {s['max_drawdown']:.2%}   (buy and hold "
          f"{s['benchmark_max_drawdown']:.2%})")
    print(f"Sharpe         {num(s['sharpe'])}   (buy and hold {num(s['benchmark_sharpe'])})")
    print(f"Trades         {s['trades']}, win rate {pct(s['win_rate']).lstrip('+')}, "
          f"profit factor {num(s['profit_factor'])}")
    print(f"Fees           {s['fees']:,.2f}")
    print("Signals        " + ", ".join(
        f"{k} {v}" for k, v in result.engine.signal_counts.items()))
    if silent := [k for k, v in result.engine.signal_counts.items() if not v]:
        print(f"NOTE: {', '.join(silent)} had no usable data here, so this run did not test them.")
    if result.risk.state.halted:
        print(f"HALTED during the run: {result.risk.state.halted}")
    if result.synthetic:
        print(SYNTHETIC_NOTE)
    return 0


def cmd_fetch(cfg: Config, args) -> int:
    for path in download(cfg, args.days, args.data):
        print(path)
    return 0


def _serve(args) -> None:
    server = make_server(args.runs, args.host, args.port)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    print(f"Dashboard: http://127.0.0.1:{server.server_port}")


def cmd_run(cfg: Config, args) -> int:
    mode, every = args.command, None
    if mode == "live":
        if blockers := Gate(cfg, args.runs).live_blockers():
            print("Live trading is locked:")
            for b in blockers:
                print(f"  - {b}")
            return 2
    if mode == "demo":
        print(SYNTHETIC_NOTE)
        feed, every = SyntheticFeed(cfg), args.every
        # Generated prices are new each time, so last demo's positions would make no sense.
        (args.runs / "demo" / "state.json").unlink(missing_ok=True)
    else:
        feed = LiveFeed(cfg)
    runner = Runner(cfg, mode, feed, build_brokers(cfg, mode), args.runs)
    if mode == "live" and (problems := first_live_check(runner)):
        print("Stopping: the first real order did not behave as expected. Check your account.")
        for p in problems:
            print(f"  - {p}")
        return 1
    if args.port:
        _serve(args)
    runner.run(args.cycles, every)
    return 0


def cmd_testnet(cfg: Config, args) -> int:
    runner = Runner(cfg, "testnet", LiveFeed(cfg), build_brokers(cfg, "testnet"), args.runs)
    passed = run_testnet(runner, args.iterations, args.every)
    print(f"{passed} of {args.iterations} iterations passed")
    return 0 if passed == args.iterations else 1


def cmd_gate(cfg: Config, args) -> int:
    gate = Gate(cfg, args.runs)
    for c in gate.checks():
        print(f"[{'x' if c['ok'] else ' '}] {c['name']}: {c['detail']}")
    blockers = gate.live_blockers()
    print("Live trading is " + ("locked." if blockers else "unlocked."))
    return 2 if blockers else 0


def cmd_status(cfg: Config, args) -> int:
    """Exit code 1 if the bot has stopped updating."""
    d = read_json(args.runs / args.mode / "dashboard.json")
    if not d:
        print(f"{args.mode} has never completed a cycle")
        return 1
    age, risk, s = time.time() - d["updated"], d["risk"], d["summary"]
    running = age <= max(300.0, 5 * cfg.poll_seconds)
    print(f"{args.mode}: {'running' if running else 'NOT RUNNING'}, "
          f"last update {age / 60:.0f} min ago")
    print(f"Equity     {d['equity']:,.2f} ({pct(s['total_return'])}; "
          f"buy and hold {pct(s['benchmark_return'])})")
    print(f"Trades     {s['trades']} closed, {len(d['positions'])} open")
    for p in d["positions"]:
        print(f"  {p['symbol']} {p['value']:,.2f}, profit {p['pnl']:+,.2f}, stop {p['stop']:,.2f}")
    problems = [f"{c['symbol']}: {c['problem']}" for c in d["coverage"] if c["problem"]]
    for line in problems:
        print(f"Problem    {line}")
    if risk["block"]:
        print(f"Blocked    {risk['block']}")
    for c in d["gate"]:
        print(f"[{'x' if c['ok'] else ' '}] {c['name']}: {c['detail']}")
    return 0 if running else 1


def cmd_reset(cfg: Config, args) -> int:
    lock = RunLock(args.runs / args.mode)
    path = args.runs / args.mode / "state.json"
    try:
        state = read_json(path)
        if not state:
            print(f"no saved state for {args.mode}")
            return 1
        if state["journal"]:
            print("an order is still unresolved; start the bot so it can check the exchange")
            return 1
        risk = state["risk"]
        print(f"clearing: {risk['halted'] or risk['entries_blocked'] or 'nothing'}")
        # Restart the drawdown clock from here, or the same drawdown would halt it again.
        risk |= {"halted": "", "entries_blocked": "", "peak": 0.0, "alerted": []}
        write_json(path, state)
    finally:
        lock.release()
    return 0


def cmd_dashboard(cfg: Config, args) -> int:
    server = make_server(args.runs, port=args.port)
    print(f"Dashboard: http://127.0.0.1:{server.server_port}  (Ctrl+C to stop)")
    server.serve_forever()
    return 0


def parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="tradebot", description="Six-engine trading system")
    p.add_argument("--config", type=Path, help="TOML file; built-in defaults if omitted")
    p.add_argument("--runs", type=Path, default=Path("runs"), help="where state is kept")
    p.add_argument("--data", type=Path, default=Path("data_cache"), help="downloaded history")
    sub = p.add_subparsers(dest="command", required=True)

    def add(name: str, fn, text: str) -> argparse.ArgumentParser:
        c = sub.add_parser(name, help=text)
        c.set_defaults(fn=fn)
        return c

    c = add("backtest", cmd_backtest, "simulate over history")
    c.add_argument("--synthetic", action="store_true", help="use generated prices")
    c.add_argument("--days", type=int, default=365, help="length of synthetic history")
    c.add_argument("--seed", type=int, default=7)
    c = add("fetch", cmd_fetch, "download real history for backtests")
    c.add_argument("--days", type=int, default=730)
    for name, text in (("demo", "paper trade generated prices, offline"),
                       ("paper", "paper trade live prices"),
                       ("live", "trade real money (locked until validated)")):
        c = add(name, cmd_run, text)
        c.add_argument("--cycles", type=int, help="stop after this many; default runs forever")
        c.add_argument("--port", type=int, default=8787, help="dashboard port, 0 for none")
        c.add_argument("--host", default="127.0.0.1",
                       help="dashboard address; it has no password, so keep it private")
        if name == "demo":
            c.add_argument("--every", type=float, default=1.0, help="seconds between bars")
    c = add("testnet", cmd_testnet, "full cycles plus test orders (no real money)")
    c.add_argument("--iterations", type=int, default=10)
    c.add_argument("--every", type=float, default=30.0, help="seconds between iterations")
    add("gate", cmd_gate, "show what still blocks live trading")
    c = add("status", cmd_status, "is the bot running, and how is it doing")
    c.add_argument("mode", nargs="?", default="paper", choices=["paper", "live", "demo"])
    c = add("reset-halt", cmd_reset, "clear a halt after you have looked into it")
    c.add_argument("mode", choices=["paper", "testnet", "live", "demo"])
    c = add("dashboard", cmd_dashboard, "serve the dashboard only")
    c.add_argument("--port", type=int, default=8787)
    return p


def main(argv: list[str] | None = None) -> int:
    args = parser().parse_args(argv)
    try:
        return args.fn(load_config(args.config), args)
    except KeyboardInterrupt:
        print("stopped; open positions and state are saved")
        return 130
    except (ConfigError, MissingCredentials, RunnerError, AlreadyRunning, *FEED_ERRORS) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
