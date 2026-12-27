import random

import pytest

from tests.helpers import bars, snap
from tradebot.config import Config
from tradebot.engines import build_engines
from tradebot.indicators import zscore
from tradebot.models import Bar, Market, Quote, Signal, Trade
from tradebot.router import SignalRouter

CFG = Config()
E = {e.name: e for e in build_engines(CFG)}


def noise(n=120, seed=1, drift=0.0):
    rng, p, out = random.Random(seed), 100.0, []
    for _ in range(n):
        p *= 1 + drift + rng.gauss(0, 0.005)
        out.append(p)
    return out


def with_flow(shares, volumes=None):
    bs = bars(noise(len(shares)))
    vols = volumes or [100 + i % 5 for i in range(len(shares))]
    return [Bar(b.ts, b.open, b.high, b.low, b.close, v, v * s)
            for b, s, v in zip(bs, shares, vols, strict=True)]


def test_order_flow_direction_and_abnormal_volume():
    base = [0.5 + 0.02 * (-1) ** i for i in range(75)]
    buying = with_flow(base + [0.8] * 5, [100 + i % 5 for i in range(79)] + [1000])
    s = E["order_flow"].evaluate(snap(buying))
    assert s.score > 0.5 and s.meta["abnormal_volume"] and s.meta["institutional_like"]
    s = E["order_flow"].evaluate(snap(with_flow(base + [0.2] * 5)))
    assert s.score < -0.5 and not s.meta["abnormal_volume"]


def test_order_flow_estimate_is_marked_and_less_confident():
    s = E["order_flow"].evaluate(snap(bars(noise()), "SPY", Market.STOCK))
    assert s.meta["estimated"] and s.confidence <= 0.5


def test_momentum_follows_trend_and_flags_breakout():
    up = E["momentum"].evaluate(snap(bars(noise(drift=0.004))))
    down = E["momentum"].evaluate(snap(bars(noise(drift=-0.004))))
    assert up.score > 0.4 > -0.4 > down.score
    assert E["momentum"].evaluate(snap(bars(noise()[:-1] + [130.0]))).meta["breakout"] == 1


def test_volatility_reversal_and_regime():
    calm = [100 + 0.1 * (-1) ** i for i in range(80)]
    s = E["volatility"].evaluate(snap(bars(calm + [97.0, 97.8])))
    assert s.meta["reversal"] == 1 and s.score > 0 and s.meta["regime"] == "high"
    s = E["volatility"].evaluate(snap(bars(calm + [103.0, 102.2])))
    assert s.meta["reversal"] == -1 and s.score < 0
    assert E["volatility"].evaluate(snap(bars(calm))).score == 0


def test_whale_needs_trades_and_ignores_the_future():
    b = bars(noise())
    ts = b[-1].ts
    assert E["whale"].evaluate(snap(b)) is None
    buys = [Trade(ts - i, 100.0, 2000.0, 1) for i in range(5)]
    future = [Trade(ts + 10, 100.0, 1e6, -1)]
    s = E["whale"].evaluate(snap(b, trades=buys + future))
    assert s.score == 1 and s.meta["prints"] == 5
    small = [Trade(ts - i, 100.0, 1.0, 1) for i in range(5)]
    assert E["whale"].evaluate(snap(b, trades=small)).score == 0


def test_arbitrage_is_net_of_fees_and_rejects_stale_quotes():
    b = bars([100.0] * 80)
    ts = b[-1].ts

    def run(other_mid, age=0.0):
        q = Quote("binance", 99.99, 100.01, ts)
        o = Quote("coinbase", other_mid - 0.01, other_mid + 0.01, ts - age)
        return E["arbitrage"].evaluate(snap(b, quote=q, venue_quotes={"binance": q, "coinbase": o}))

    small = run(100.3)  # 30 bps gap is less than 10 + 60 bps of fees
    assert not small.meta["opportunity"] and small.score > 0.9
    big = run(102.0)
    assert big.meta["opportunity"] and big.meta["best"]["buy"] == "binance"
    assert run(102.0, age=60) is None


@pytest.mark.parametrize("name", E)
def test_engines_abstain_on_short_history(name):
    assert E[name].evaluate(snap(bars([100.0] * 5))) is None


def sig(engine, score, conf=1.0):
    return Signal(engine, "BTC/USDT", 0, score, conf, "")


def test_router_weighting_and_agreement():
    r, s = SignalRouter(CFG), snap(bars(noise()))
    assert r.score([sig("order_flow", 1), sig("momentum", 0)]) == pytest.approx(0.5)
    assert r.score([]) == 0
    both = [sig("order_flow", 0.8), sig("momentum", 0.8)]
    assert r.decide(s, both, False, None).action == "enter"
    lone = r.decide(s, both[:1], False, None)
    assert lone.action == "hold" and "agree" in lone.blocked[0]
    assert r.decide(s, both, False, s.as_of - 3600).blocked == ["cooldown"]


def test_router_conditions_block_entries_but_not_exits():
    r, b = SignalRouter(CFG), bars(noise())
    wide = Quote("binance", 99.0, 101.0, b[-1].ts)
    good = [sig("order_flow", 0.8), sig("momentum", 0.8)]
    bad = [sig("order_flow", -0.8), sig("momentum", -0.8)]
    assert r.decide(snap(b, quote=wide), good, False, None).action == "hold"
    assert r.decide(snap(b, quote=wide), bad, True, None).action == "exit"
    assert r.decide(snap(b, tradable=False), bad, True, None).action == "hold"
    stale = snap(b)
    stale.as_of += 3 * 3600
    assert "stale data" in r.decide(stale, good, False, None).blocked


def test_zscore_of_constant_sample_is_zero():
    assert zscore(0.1 + 0.2, [0.3] * 49) == 0


def test_signal_range_is_enforced():
    with pytest.raises(ValueError):
        sig("x", 1.5)
