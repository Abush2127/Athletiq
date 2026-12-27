from statistics import fmean

import pytest

from tests.helpers import bars
from tradebot.backtest import run_backtest
from tradebot.config import Config
from tradebot.data.history import History, load, validate_bars
from tradebot.data.providers import DataError
from tradebot.data.synthetic import generate
from tradebot.engine import TradingEngine
from tradebot.models import Bar, Market, Order, Side


@pytest.fixture(scope="module")
def result():
    return run_backtest(Config(), generate(Config(), 120))


def test_all_engines_trade_both_markets_and_the_books_balance(result):
    pf = result.portfolio
    assert all(result.engine.signal_counts.values())
    assert {("/" in f["symbol"]) for f in pf.fills} == {True, False}
    assert pf.equity == pytest.approx(pf.initial + pf.realized + pf.unrealized)
    assert min(pf.cash.values()) >= -1e-6
    assert result.executor.stats.filled == len(pf.fills) == result.executor.stats.submitted


def test_same_input_gives_same_output(result):
    again = run_backtest(Config(), generate(Config(), 120))
    assert again.portfolio.curve == result.portfolio.curve


def test_truncating_the_future_does_not_change_the_past(result):
    """The strongest look-ahead check: history up to T must not depend on data after T."""
    data = generate(Config(), 120)
    cut = data[0].bars[len(data[0].bars) // 2].ts
    short = [History(h.symbol, h.market, [b for b in h.bars if b.ts <= cut], h.source, h.trades,
                     h.venue_mids) for h in data]
    curve = run_backtest(Config(), short).portfolio.curve
    assert curve == result.portfolio.curve[:len(curve)]


def test_no_edge_before_costs_on_unpredictable_prices():
    cfg = Config()
    cfg.costs.venue_fee_bps["kraken"] = 0.0
    cfg.costs.crypto_slippage_bps = cfg.costs.stock_slippage_bps = 0.0
    returns = [run_backtest(cfg, generate(cfg, 60, seed, trends=False)).summary["total_return"]
               for seed in range(8)]
    # One run varies by about 3.3% (measured over 120 seeds), so this is three standard errors.
    assert abs(fmean(returns)) < 3 * 0.033 / len(returns) ** 0.5, returns


class OneBuy(TradingEngine):
    """Buys once, at the close of the last flat bar."""

    calls = 0

    def plan(self, snaps, ts):
        self.calls += 1
        self.risk.update(self.pf, ts)
        if self.calls != 63:
            return []
        return [Order("x", "BTC/USD", Market.CRYPTO, Side.BUY, 1.0, "signal", ts, 100, 5.0)]


def scripted(monkeypatch, tail):
    monkeypatch.setattr("tradebot.backtest.TradingEngine", OneBuy)
    cfg = Config()
    cfg.universe.stock = []
    flat = bars([100.0] * 63)
    out = [Bar(flat[-1].ts + 3600 * (i + 1), *ohlc, 100.0) for i, ohlc in enumerate(tail)]
    return run_backtest(cfg, [History("BTC/USD", Market.CRYPTO, flat + out, "test")]).portfolio


def test_orders_fill_at_the_next_open(monkeypatch):
    pf = scripted(monkeypatch, [(102, 103, 101, 102.5)])
    assert pf.fills[0]["price"] == pytest.approx(102, rel=1e-3)


def test_stop_fills_at_stop_or_at_a_worse_gap_open(monkeypatch):
    touched = scripted(monkeypatch, [(100, 100.5, 99.5, 100), (100, 100, 90, 92)])
    assert touched.trades[0].exit == pytest.approx(95.5, rel=2e-3)  # 100.5 high trails the stop
    gapped = scripted(monkeypatch, [(100, 100.5, 99.5, 100), (80, 81, 79, 80)])
    assert gapped.trades[0].exit == pytest.approx(80, rel=2e-3)


def test_crash_halts_and_flattens():
    cfg = Config()
    cfg.risk.max_drawdown, cfg.risk.drawdown_alerts = 0.01, []
    r = run_backtest(cfg, generate(cfg, 120, trends=False))
    assert r.risk.state.halted
    assert not r.portfolio.positions
    halted_at = r.risk.state.alerts[[a["level"] for a in r.risk.state.alerts].index("critical")]
    assert not [f for f in r.portfolio.fills
                if f["side"] == "buy" and f["ts"] > halted_at["ts"]]


def test_missing_and_corrupt_history(tmp_path):
    with pytest.raises(DataError):
        load(Config(), tmp_path)
    good = bars([100.0] * 3)
    with pytest.raises(DataError):
        validate_bars("X", [good[1], good[0]])
    with pytest.raises(DataError):
        validate_bars("X", [Bar(1, 100, 99, 98, 100, 1)])
