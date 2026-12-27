import json
import threading
import time
import urllib.request

import pytest

from tests.helpers import FakeHttp, http_error
from tradebot import gate as gate_module
from tradebot.cli import main
from tradebot.config import Config
from tradebot.data.feed import LiveFeed, Scan
from tradebot.data.history import download, load
from tradebot.data.synthetic import SyntheticFeed
from tradebot.execution import OrderUnknown, PaperBroker
from tradebot.gate import CONFIRM_PHRASE, CONFIRM_VAR, Gate
from tradebot.models import Market, Side
from tradebot.runner import Runner, RunnerError, first_live_check, run_testnet
from tradebot.server import make_server
from tradebot.store import AlreadyRunning, read_json, write_json


@pytest.fixture(autouse=True)
def fast(monkeypatch):
    monkeypatch.setattr("tradebot.runner.time.sleep", lambda s: None)


def quiet(*_):
    pass


def paper(cfg):
    return {m: PaperBroker(cfg) for m in cfg.markets()}


class Exchange(PaperBroker):
    """A paper broker with an account behind it, standing in for a testnet."""

    def __init__(self, cfg, leak=0.0):
        super().__init__(cfg, "fake-testnet")
        self.units, self.cash, self.leak, self.fail = {}, 1e6, leak, False

    def submit(self, order, quote):
        if self.fail:
            raise OrderUnknown("timeout")
        f = super().submit(order, quote)
        sign = 1 if order.side is Side.BUY else -1
        self.units[f.symbol] = self.units.get(f.symbol, 0) + sign * f.qty
        self.cash -= sign * f.qty * f.price + f.fee + self.leak
        return f

    def lookup(self, order):
        raise OrderUnknown("still down")

    def balances(self):
        return {**{s: self.units.get(s, 0.0) for s, _ in self.cfg.symbols()}, "cash": self.cash}


class ProbeFeed(SyntheticFeed):
    """Synthetic feed with the `sources[market].quote()` lookup the probe uses."""

    @property
    def sources(self):
        feed = self

        class Source:
            def quote(self, symbol):
                scan = feed.scan()
                return next(s.quote for s in scan.snapshots if s.symbol == symbol)

        return {m: Source() for m in Market}


def crypto_cfg():
    cfg = Config()
    cfg.universe.stock = []
    return cfg


def test_restart_continues_with_the_same_books(tmp_path):
    cfg, feed = Config(), SyntheticFeed(Config())
    r = Runner(cfg, "demo", feed, paper(cfg), tmp_path, quiet)
    r.run(40, 0)
    before = r.pf.to_dict()
    assert before["fills"]
    with pytest.raises(AlreadyRunning):
        Runner(cfg, "demo", feed, paper(cfg), tmp_path, quiet)
    r.lock.release()
    again = Runner(cfg, "demo", feed, paper(cfg), tmp_path, quiet)
    assert json.dumps(again.pf.to_dict()) == json.dumps(before)
    again.lock.release()


def test_removing_a_held_symbol_is_refused(tmp_path):
    cfg = crypto_cfg()
    r = Runner(cfg, "demo", SyntheticFeed(cfg), paper(cfg), tmp_path, quiet)
    while not r.pf.positions:
        r.cycle()
    r.lock.release()
    cfg.universe.crypto = [s for s in cfg.universe.crypto if s not in r.pf.positions]
    with pytest.raises(RunnerError):
        Runner(cfg, "demo", r.feed, paper(cfg), tmp_path, quiet)


def test_data_outage_is_reported_and_trades_nothing(tmp_path):
    cfg = crypto_cfg()

    class Down:
        source = "x"

        def scan(self):
            return Scan([], {"BTC/USD": "bars: timeout"})

    r = Runner(cfg, "paper", Down(), paper(cfg), tmp_path, quiet)
    assert r.cycle() == ["BTC/USD: bars: timeout"] and not r.pf.fills
    assert Gate(cfg, tmp_path).evidence()["paper_seconds"] == 0


def test_ten_testnet_iterations_satisfy_that_gate_check(tmp_path):
    cfg = crypto_cfg()
    r = Runner(cfg, "testnet", ProbeFeed(cfg), {Market.CRYPTO: Exchange(cfg)}, tmp_path, quiet)
    assert run_testnet(r, 9, 0) == 9
    assert not r.gate.checks()[1]["ok"]
    assert run_testnet(r, 1, 0) == 1
    assert r.gate.checks()[1]["ok"]
    r.gate.record_testnet(False, "boom")  # the streak must be unbroken
    assert not r.gate.checks()[1]["ok"]


def test_probe_catches_money_the_books_did_not_expect(tmp_path):
    cfg = crypto_cfg()
    broker = {Market.CRYPTO: Exchange(cfg, leak=1.0)}
    r = Runner(cfg, "testnet", ProbeFeed(cfg), broker, tmp_path, quiet)
    assert run_testnet(r, 1, 0) == 0


def test_missing_units_block_new_entries(tmp_path):
    cfg = crypto_cfg()
    ex = Exchange(cfg)
    r = Runner(cfg, "testnet", ProbeFeed(cfg), {Market.CRYPTO: ex}, tmp_path, quiet)
    while not r.pf.positions:
        r.cycle()
    ex.units.clear()
    assert r.reconcile(0) and r.risk.entry_block


def test_unknown_order_survives_a_restart(tmp_path):
    cfg = crypto_cfg()
    ex = Exchange(cfg)
    ex.fail = True
    r = Runner(cfg, "testnet", ProbeFeed(cfg), {Market.CRYPTO: ex}, tmp_path, quiet)
    while not r.executor.unresolved:
        r.cycle()
    r.lock.release()
    again = Runner(cfg, "testnet", r.feed, {Market.CRYPTO: ex}, tmp_path, quiet)
    assert again.executor.unresolved.id == r.executor.unresolved.id
    assert "outcome unknown" in again.risk.entry_block


def passing(cfg, runs):
    g = Gate(cfg, runs)
    g.record_backtest({"trades": 99, "total_return": 0.1, "max_drawdown": 0.05}, ["coinbase"],
                      curve(100, 105, 110))
    for _ in range(10):
        g.record_testnet(True, "ok")
    g.record_paper(73 * 3600)
    return g


def curve(*equity, age_days=0.0):
    """One point a year, ending `age_days` ago."""
    end = time.time() - age_days * 86400
    return [(end - 365 * 86400 * i, e, e) for i, e in enumerate(reversed(equity))][::-1]


@pytest.mark.parametrize(("points", "ok"), [
    (curve(100, 130, 120, 121, 122), True),
    (curve(100, 130, 120, 115, 110), False),  # up overall, but losing for two years
    (curve(100, 105, 110, age_days=30), False),  # stale prices
])
def test_gate_judges_the_recent_part_of_a_backtest(tmp_path, points, ok):
    g = Gate(Config(), tmp_path)
    g.record_backtest({"trades": 99, "total_return": 0.1, "max_drawdown": 0.05}, ["coinbase"],
                      points)
    assert g.checks()[0]["ok"] is ok


def test_gate_needs_every_check_and_the_confirmation(tmp_path, monkeypatch):
    cfg = Config()
    monkeypatch.delenv(CONFIRM_VAR, raising=False)
    g = passing(cfg, tmp_path)
    assert len(g.live_blockers()) == 1
    monkeypatch.setenv(CONFIRM_VAR, CONFIRM_PHRASE)
    assert g.live_blockers() == []
    g.record_backtest({"trades": 99, "total_return": 0.1, "max_drawdown": 0.05}, ["synthetic"],
                      curve(100, 105, 110))
    assert len(g.live_blockers()) == 1


def test_changing_config_or_code_relocks_live(tmp_path, monkeypatch):
    monkeypatch.setenv(CONFIRM_VAR, CONFIRM_PHRASE)
    passing(Config(), tmp_path)
    changed = Config()
    changed.risk.risk_per_trade = 0.01
    assert len(Gate(changed, tmp_path).live_blockers()) == 3
    monkeypatch.setattr(gate_module, "code_fingerprint", lambda: "different")
    assert len(Gate(Config(), tmp_path).live_blockers()) == 3


def test_live_command_is_locked_by_default(tmp_path, capsys):
    assert main(["--runs", str(tmp_path), "live", "--cycles", "1"]) == 2
    assert "locked" in capsys.readouterr().out
    assert not (tmp_path / "live").exists()


def test_status_notices_a_bot_that_stopped(tmp_path, capsys):
    args = ["--runs", str(tmp_path), "status"]
    assert main(args) == 1  # never ran
    cfg = crypto_cfg()
    Runner(cfg, "paper", SyntheticFeed(cfg), paper(cfg), tmp_path, quiet).cycle()
    assert main(args) == 0
    path = tmp_path / "paper" / "dashboard.json"
    state = read_json(path)
    write_json(path, state | {"updated": state["updated"] - 3600})
    assert main(args) == 1 and "NOT RUNNING" in capsys.readouterr().out


def feed_routes(now):
    first = int(now // 3600 * 3600) - 80 * 3600
    ticker = {"bid": "99.9", "ask": "100.1"}
    when = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(now))
    routes = {
        ("GET", "/0/public/OHLC"): {"error": [], "result": {"X": [
            [first + i * 3600, "100", "102", "99", "101", "100.5", "5", 9] for i in range(81)],
            "last": 1}},
        ("GET", "/0/public/Trades"): {"error": [], "result": {
            "X": [["100", "2", now, "s", "m", "", 1]], "last": "1"}},
        ("GET", "/0/public/Ticker"): {"error": [], "result": {"X": {
            "a": ["100.1"], "b": ["99.9"]}}},
    }
    for s in ("BTC", "ETH", "SOL"):
        routes["GET", f"/products/{s}-USD/ticker"] = ticker
        routes["GET", f"/products/{s}-USD/candles"] = [
            [first + i * 3600, 99, 102, 100, 101, 5] for i in range(81)][::-1]
        routes["GET", f"/products/{s}-USD/trades"] = [
            {"time": when, "price": "100", "size": "2", "side": "buy"}]
    routes["GET", "/products/ETH-USD/ticker"] = http_error(404)
    return routes


@pytest.mark.parametrize("venue", ["kraken", "coinbase"])
def test_live_feed_parses_drops_the_open_bar_and_isolates_failures(venue):
    cfg = crypto_cfg()
    cfg.crypto_exchange = venue
    scan = LiveFeed(cfg, FakeHttp(feed_routes(time.time()))).scan()
    # Coinbase's ETH quote is down: fatal where we trade, only a warning elsewhere.
    broken = scan.errors if venue == "coinbase" else scan.warnings
    assert list(broken) == ["ETH/USD"] and len(scan.snapshots) == (2 if scan.errors else 3)
    btc = scan.snapshots[0]
    assert len(btc.bars) == 80 and btc.bars[-1].ts <= time.time()
    b = btc.bars[0]
    assert (b.open, b.high, b.low, b.close, b.volume, b.taker_buy) == (100, 102, 99, 101, 5, None)
    assert btc.trades[0].side == -1 and btc.quote.venue == venue
    assert set(btc.venue_quotes) == {"coinbase", "kraken"}


def test_download_round_trip(tmp_path):
    cfg = crypto_cfg()
    download(cfg, 3, tmp_path, FakeHttp(feed_routes(time.time())))
    data = load(cfg, tmp_path)
    assert [h.source for h in data] == ["coinbase"] * 3
    assert len(data[0].bars) in (71, 72)  # 71 finished bars unless it is exactly on the hour


def test_first_live_start_checks_a_real_fill_once(tmp_path):
    cfg = crypto_cfg()
    ex = Exchange(cfg, leak=1.0)
    ex.verified_by_testnet = False
    r = Runner(cfg, "live", ProbeFeed(cfg), {Market.CRYPTO: ex}, tmp_path, quiet)
    assert first_live_check(r)  # a dollar went missing, so it must refuse to go on
    ex.leak = 0.0
    assert first_live_check(r) == [] and r.pf.fills == []
    cash = ex.cash
    assert first_live_check(r) == [] and ex.cash == cash


def test_dashboard_serves_state(tmp_path):
    assert main(["--runs", str(tmp_path), "demo", "--cycles", "2", "--every", "0",
                 "--port", "0"]) == 0
    server = make_server(tmp_path, port=0)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}"
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    data = json.load(opener.open(f"{base}/api/state?mode=../../etc"))
    assert data["modes"] == ["demo"] and data["state"]["source"] == "synthetic"
    assert len(data["state"]["engines"]) == 5
    assert b"<title>" in opener.open(base).read()
    server.shutdown()
