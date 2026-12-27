import json

import pytest

from tests.helpers import bars, snap
from tradebot.analytics import max_drawdown, summarize
from tradebot.config import Config, ConfigError, load_config
from tradebot.execution import (
    Broker,
    ExecutionRouter,
    OrderRejected,
    OrderUnknown,
    PaperBroker,
)
from tradebot.models import Fill, Market, Order, Quote, Side
from tradebot.portfolio import Portfolio
from tradebot.risk import RiskManager

C = Market.CRYPTO


def order(side=Side.BUY, qty=1.0, sym="BTC/USD", stop=5.0):
    return Order(f"o{side}{qty}", sym, C, side, qty, "signal", 0, 100.0, stop, ("momentum",))


def fill(side, qty, price, fee=0.0, base_fee=0.0, ts=0.0):
    return Fill("f", "BTC/USD", C, side, qty, price, ts, "t", fee, base_fee)


# --- config

def test_default_file_matches_built_in_defaults():
    assert load_config("config/default.toml") == Config()
    assert load_config("config/daily.toml").interval == "1d"


@pytest.mark.parametrize("text", [
    "nonsense = 1", "[risk]\nmax_postion_pct = 0.1", "[risk]\nmax_gross_exposure = 2.0",
    "[risk]\natr_stop_mult = 0.0", "[gate]\nmin_testnet_iterations = 1", "interval = '2h'",
    "lookback = 'x'", "[risk]\nmax_drawdown = 0.05", "[universe]\ncrypto = ['BTC/USD','ETH/EUR']",
])
def test_bad_config_is_rejected(tmp_path, text):
    (tmp_path / "c.toml").write_text(text)
    with pytest.raises(ConfigError):
        load_config(tmp_path / "c.toml")


# --- portfolio

def test_accounting_identity_with_both_fee_kinds():
    pf = Portfolio({"crypto": 1000.0})
    pf.apply(fill(Side.BUY, 2, 100, fee=1), order())
    pf.apply(fill(Side.SELL, 1, 110, fee=0.5), order(Side.SELL))
    pf.mark("BTC/USD", 120)
    assert pf.equity == pytest.approx(1000 - 201 + 109.5 + 120)
    assert pf.equity == pytest.approx(pf.initial + pf.realized + pf.unrealized)
    pf.apply(fill(Side.SELL, 1, 120), order(Side.SELL))
    pf.apply(fill(Side.BUY, 1, 100, base_fee=0.001), order())
    assert pf.positions["BTC/USD"].qty == pytest.approx(0.999)
    assert pf.equity == pytest.approx(pf.initial + pf.realized + pf.unrealized)
    assert pf.fees == pytest.approx(1.6)


def test_cannot_oversell():
    pf = Portfolio({"crypto": 1000.0})
    pf.apply(fill(Side.BUY, 1, 100), order())
    with pytest.raises(ValueError):
        pf.apply(fill(Side.SELL, 2, 100), order(Side.SELL))


def test_portfolio_survives_json():
    pf = Portfolio({"crypto": 1000.0}, symbols=["BTC/USD"])
    pf.apply(fill(Side.BUY, 2, 100), order())
    pf.apply(fill(Side.SELL, 1, 90), order(Side.SELL))
    pf.mark("BTC/USD", 95)
    pf.record(1.0)
    assert Portfolio.from_dict(json.loads(json.dumps(pf.to_dict()))) == pf


def test_benchmark_holds_equal_weights():
    pf = Portfolio({"crypto": 100.0}, symbols=["A", "B"])
    pf.mark("A", 10)
    pf.mark("A", 20)
    assert pf.benchmark == 150  # B has not started, so its half is still cash
    pf.mark("B", 5)
    pf.mark("B", 2.5)
    assert pf.benchmark == 125


def test_drawdown_and_empty_summary():
    assert max_drawdown([100, 120, 90, 130]) == pytest.approx(0.25)
    assert summarize(Portfolio({"crypto": 100.0}))["total_return"] == 0


# --- risk

def make_risk(**kw):
    cfg = Config()
    for k, v in kw.items():
        setattr(cfg.risk, k, v)
    return cfg, RiskManager(cfg), Portfolio(cfg.starting_cash())


def wavy():
    return snap(bars([100 + 2 * (-1) ** i for i in range(80)]))


def test_size_loses_the_set_risk_at_the_stop():
    cfg, risk, pf = make_risk(max_position_pct=1.0, max_crypto_exposure=1.0)
    qty, stop, why = risk.size_entry(pf, wavy(), {}, 0)
    assert not why and qty * stop == pytest.approx(pf.equity * cfg.risk.risk_per_trade)


def test_size_respects_position_exposure_count_and_cash():
    cfg, risk, pf = make_risk(risk_per_trade=0.05)
    s = wavy()
    qty, _, _ = risk.size_entry(pf, s, {}, 0)
    assert qty * s.quote.ask == pytest.approx(pf.equity * cfg.risk.max_position_pct)
    full = {C: pf.equity * cfg.risk.max_crypto_exposure}
    assert risk.size_entry(pf, s, full, 0)[2] == "crypto exposure limit"
    assert risk.size_entry(pf, s, {}, cfg.risk.max_positions)[2] == "max positions"
    pf.cash["crypto"] = 1.0
    assert risk.size_entry(pf, s, {}, 0)[2] == "cash limit"


def test_daily_loss_blocks_until_next_day_and_drawdown_latches():
    _, risk, pf = make_risk()
    risk.update(pf, 0)
    pf.cash["crypto"] -= 3500  # -3.5% of 100k
    risk.update(pf, 60)
    assert risk.entry_block == "daily loss limit"
    pf.record(60)
    risk.update(pf, 86400)
    assert not risk.entry_block
    pf.cash["crypto"] -= 13000
    risk.update(pf, 86460)
    assert "max drawdown" in risk.entry_block
    pf.cash["crypto"] += 50000
    risk.update(pf, 3 * 86400)
    assert "max drawdown" in risk.entry_block
    levels = [a["message"] for a in risk.state.alerts if "alert" in a["message"]]
    assert len(levels) == 2  # 5% and 10%, once each


def test_trailing_stop_only_rises():
    _, risk, pf = make_risk()
    pf.apply(fill(Side.BUY, 1, 100), order(stop=5))
    pos = pf.positions["BTC/USD"]
    assert pos.stop == 95
    risk.trail(pos, 110)
    risk.trail(pos, 101)
    assert pos.stop == 105


# --- execution

QUOTES = {"BTC/USD": Quote("x", 99.9, 100.1, 0)}


def test_paper_fill_is_worse_than_the_quote():
    b = PaperBroker(Config())
    buy, sell = (b.submit(order(s), QUOTES["BTC/USD"]) for s in Side)
    assert buy.price > 100.1 and sell.price < 99.9 and buy.fee > 0


def test_buy_is_clipped_to_cash():
    cfg = Config()
    pf = Portfolio({"crypto": 500.0})
    ExecutionRouter(cfg, {C: PaperBroker(cfg)}, pf).execute([order(qty=100)], QUOTES)
    assert pf.cash["crypto"] == pytest.approx(0, abs=1e-6)


class ScriptedBroker(Broker):
    name = "scripted"

    def __init__(self, submit, lookup=None):
        self.script, self.found, self.sent = submit, lookup, 0

    def submit(self, order, quote):
        self.sent += 1
        if isinstance(self.script, Exception):
            raise self.script
        return self.script

    def lookup(self, order):
        if isinstance(self.found, Exception):
            raise self.found
        return self.found


def test_rejection_is_journaled_and_changes_nothing():
    journal, pf = [], Portfolio({"crypto": 1000.0})
    ex = ExecutionRouter(Config(), {C: ScriptedBroker(OrderRejected("no"))}, pf, journal.append)
    assert ex.execute([order()], QUOTES) == [] and pf.equity == 1000
    assert journal[0].id and journal[-1] is None


def test_unknown_outcome_stops_all_orders_until_resolved():
    journal, pf = [], Portfolio({"crypto": 1000.0})
    b = ScriptedBroker(OrderUnknown("timeout"), OrderUnknown("still"))
    ex = ExecutionRouter(Config(), {C: b}, pf, journal.append)
    ex.execute([order(qty=1), order(qty=2)], QUOTES)
    assert b.sent == 1 and journal[-1] is not None
    ex.execute([order(qty=2)], QUOTES)
    assert b.sent == 1  # still unresolved, so nothing new went out
    b.found, b.script = fill(Side.BUY, 1, 100), OrderRejected("no")
    ex.execute([order(qty=2)], QUOTES)
    assert b.sent == 2 and pf.positions["BTC/USD"].qty == 1 and ex.unresolved is None
