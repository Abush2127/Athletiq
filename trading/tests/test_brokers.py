import hashlib
import hmac
import time
import urllib.parse

import pytest

from tests.helpers import FakeHttp, http_error
from tradebot.brokers import ENDPOINTS, MissingCredentials, build_brokers
from tradebot.brokers.alpaca import AlpacaBroker
from tradebot.brokers.binance import BinanceBroker
from tradebot.config import Config
from tradebot.execution import OrderRejected, OrderUnknown
from tradebot.http import NetworkError
from tradebot.models import Market, Order, Quote, Side

Q = Quote("binance", 99.9, 100.1, 0)
INFO = {"symbols": [{"baseAsset": "BTC", "quoteAsset": "USDT", "filters": [
    {"filterType": "LOT_SIZE", "minQty": "0.00100000", "maxQty": "9000.0",
     "stepSize": "0.00100000"},
    {"filterType": "MARKET_LOT_SIZE", "minQty": "0.0", "maxQty": "100.0", "stepSize": "0.0"},
    {"filterType": "NOTIONAL", "minNotional": "5.0"}]}]}
DONE = {"status": "FILLED", "executedQty": "1.234", "cummulativeQuoteQty": "123.4", "orderId": 9,
        "transactTime": 1000, "fills": [
            {"price": "100", "qty": "1.234", "commission": "0.001", "commissionAsset": "BTC"}]}
ACCOUNT = {"balances": [{"asset": "BTC", "free": "1", "locked": "0.5"},
                        {"asset": "USDT", "free": "900", "locked": "0"}]}


@pytest.fixture(autouse=True)
def fast(monkeypatch):
    monkeypatch.setattr(time, "sleep", lambda s: None)


def make_order(qty=1.23456, market=Market.CRYPTO, age=100.0):
    return Order("tb1", "BTC/USDT" if market is Market.CRYPTO else "SPY", market, Side.BUY, qty,
                 "signal", time.time() - age, 100.0)


def binance(post, query=None, trades=()):
    http = FakeHttp({
        ("GET", "/api/v3/time"): lambda q, b: {"serverTime": int(time.time() * 1000)},
        ("GET", "/api/v3/exchangeInfo"): INFO, ("GET", "/api/v3/account"): ACCOUNT,
        ("POST", "/api/v3/order"): post, ("GET", "/api/v3/order"): query,
        ("GET", "/api/v3/myTrades"): list(trades)})
    return BinanceBroker(Config(), http, "https://x.test", "key", "secret", "t"), http


def posts(http):
    return [c for c in http.calls if c[0] == "POST"]


def test_binance_rounds_down_signs_and_reads_base_fee():
    broker, http = binance(DONE)
    fill = broker.submit(make_order(), Q)
    q = posts(http)[0][2]
    assert float(q["quantity"]) == 1.234
    assert q["newClientOrderId"] == "tb1" and q["type"] == "MARKET"
    sig = q.pop("signature")
    payload = urllib.parse.urlencode(q)
    assert sig == hmac.new(b"secret", payload.encode(), hashlib.sha256).hexdigest()
    assert fill.price == pytest.approx(100) and fill.base_fee == 0.001 and fill.fee == 0


def test_binance_minimums_are_checked_before_sending():
    broker, http = binance(DONE)
    for qty in (0.0001, 0.01):  # under minQty, then under minNotional
        with pytest.raises(OrderRejected):
            broker.submit(make_order(qty), Q)
    assert not posts(http)


def test_binance_lost_response_finds_the_order_without_resending():
    broker, http = binance(NetworkError("timeout"), DONE, DONE["fills"])
    assert broker.submit(make_order(), Q).qty == 1.234
    assert len(posts(http)) == 1


def test_binance_lost_request_and_unreachable_exchange():
    broker, _ = binance(NetworkError("timeout"), http_error(400, -2013))
    with pytest.raises(OrderRejected):
        broker.submit(make_order(), Q)
    broker, _ = binance(http_error(503), NetworkError("down"))
    with pytest.raises(OrderUnknown):
        broker.submit(make_order(), Q)


def test_binance_does_not_rule_out_a_fresh_order():
    broker, _ = binance(DONE, http_error(400, -2013))
    with pytest.raises(OrderUnknown):
        broker.lookup(make_order(age=0))
    assert broker.lookup(make_order(age=60)) is None


def test_binance_balances():
    b = binance(DONE)[0].balances()
    assert b["BTC/USDT"] == 1.5 and b["ETH/USDT"] == 0 and b["cash"] == 900


def alpaca(post, **routes):
    http = FakeHttp({("POST", "/v2/orders"): post, **routes.get("extra", {})})
    broker = AlpacaBroker(Config(), http, "https://x.test", "key", "secret", "t")
    broker.fill_timeout = 0.0
    return broker, http


FILLED = {"id": "9", "status": "filled", "filled_qty": "2", "filled_avg_price": "50",
          "filled_at": "2025-01-02T15:00:00.123456789Z"}
PENDING = {"id": "9", "status": "accepted", "filled_qty": "0", "filled_avg_price": None}


def test_alpaca_waits_for_the_fill():
    broker, http = alpaca(PENDING, extra={("GET", "/v2/orders/9"): FILLED,
                                          ("DELETE", "/v2/orders/9"): None})
    fill = broker.submit(make_order(2.0, Market.STOCK), Q)
    assert (fill.qty, fill.price) == (2, 50)
    assert posts(http)[0][3]["client_order_id"] == "tb1"


def test_alpaca_books_a_partial_fill_after_cancelling():
    part = {**PENDING, "status": "canceled", "filled_qty": "0.5", "filled_avg_price": "50"}
    broker, _ = alpaca(PENDING, extra={("GET", "/v2/orders/9"): part,
                                       ("DELETE", "/v2/orders/9"): None})
    assert broker.submit(make_order(2.0, Market.STOCK), Q).qty == 0.5


def test_alpaca_lost_order_is_unknown_not_rejected():
    path = ("GET", "/v2/orders:by_client_order_id")
    broker, http = alpaca(NetworkError("timeout"), extra={path: http_error(404)})
    with pytest.raises(OrderUnknown):
        broker.submit(make_order(2.0, Market.STOCK, age=0), Q)
    assert len(posts(http)) == 1
    assert broker.lookup(make_order(2.0, Market.STOCK, age=120)) is None


def test_testnet_never_uses_live_hosts_or_keys(monkeypatch):
    live = {u for u, _ in ENDPOINTS["live"].values()}
    assert not live & {u for u, _ in ENDPOINTS["testnet"].values()}
    for market in ("BINANCE", "ALPACA"):
        monkeypatch.setenv(f"{market}_API_KEY", "real")
        monkeypatch.setenv(f"{market}_API_SECRET", "real")
    with pytest.raises(MissingCredentials):
        build_brokers(Config(), "testnet")
