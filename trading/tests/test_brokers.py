import base64
import hashlib
import hmac
import time
import urllib.parse

import pytest

from tests.helpers import FakeHttp, http_error
from tradebot.brokers import ENDPOINTS, MissingCredentials, build_brokers
from tradebot.brokers.alpaca import AlpacaBroker
from tradebot.brokers.binance import BinanceBroker
from tradebot.brokers.coinbase import CoinbaseBroker, JwtSigner
from tradebot.brokers.kraken import KrakenBroker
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


def binance_cfg():
    cfg = Config()
    cfg.crypto_exchange = "binance"
    cfg.universe.crypto = ["BTC/USDT", "ETH/USDT"]
    return cfg


def make_order(qty=1.23456, market=Market.CRYPTO, age=100.0):
    return Order("tb1", "BTC/USDT" if market is Market.CRYPTO else "SPY", market, Side.BUY, qty,
                 "signal", time.time() - age, 100.0)


def binance(post, query=None, trades=()):
    http = FakeHttp({
        ("GET", "/api/v3/time"): lambda q, b: {"serverTime": int(time.time() * 1000)},
        ("GET", "/api/v3/exchangeInfo"): INFO, ("GET", "/api/v3/account"): ACCOUNT,
        ("POST", "/api/v3/order"): post, ("GET", "/api/v3/order"): query,
        ("GET", "/api/v3/myTrades"): list(trades)})
    return BinanceBroker(binance_cfg(), http, "https://x.test", "key", "secret", "t"), http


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


def test_binance_testnet_never_uses_live_hosts_or_keys(monkeypatch):
    for v in ("binance", "alpaca"):
        assert ENDPOINTS["live"][v][0] != ENDPOINTS["testnet"][v][0]
        monkeypatch.setenv(f"{v.upper()}_API_KEY", "real")
        monkeypatch.setenv(f"{v.upper()}_API_SECRET", "real")
    with pytest.raises(MissingCredentials):
        build_brokers(binance_cfg(), "testnet")


# --- Kraken

PAIR = {"error": [], "result": {"XXBTZUSD": {
    "base": "XXBT", "quote": "ZUSD", "lot_decimals": 8, "ordermin": "0.00006", "costmin": "0.5"}}}
KSECRET = base64.b64encode(b"k" * 64).decode()
KDONE = {"status": "closed", "vol_exec": "0.5", "cost": "50", "fee": "0.2", "closetm": 1000.5,
         "cl_ord_id": "tb1"}


def ok(result):
    return {"error": [], "result": result}


def kraken(add, closed=None, dry_run=False, query=KDONE):
    http = FakeHttp({
        ("GET", "/0/public/AssetPairs"): PAIR, ("POST", "/0/private/AddOrder"): add,
        ("POST", "/0/private/QueryOrders"): ok({"T1": query}),
        ("POST", "/0/private/OpenOrders"): ok({"open": {}}),
        ("POST", "/0/private/ClosedOrders"): ok({"closed": closed or {}}),
        ("POST", "/0/private/Balance"): ok({"XXBT": "1", "XBT.F": "0.5", "ZUSD": "900"})})
    cfg = Config()
    cfg.universe.crypto = ["BTC/USD"]
    return KrakenBroker(cfg, http, "https://x.test", "key", KSECRET, "t", dry_run), http


def usd_order(qty=0.5, side=Side.BUY, age=100.0):
    return Order("tb1", "BTC/USD", Market.CRYPTO, side, qty, "signal", time.time() - age, 100.0)


def sent(http, path):
    return [c for c in http.calls if c[1].endswith(path)]


def test_kraken_signature_matches_the_published_example():
    """Example from Kraken's API authentication guide."""
    secret = ("kQH5HW/8p1uGOVjbgWA7FunAmGO8lsSUXNsu3eow76sz84Q18fWxnyRzBHCd"
              "3pd5nE9qa99HAZtuZuj6F1huXg==")
    seen = {}

    class Http:
        def request(self, method, url, headers, body):
            seen.update(headers, body=body)
            return ok({})

    b = KrakenBroker(Config(), Http(), "https://x.test", "key", secret, "t")
    b._nonce = 1616492376594 - 1
    with pytest.MonkeyPatch.context() as mp:
        mp.setattr(time, "time_ns", lambda: 0)
        b._private("AddOrder", ordertype="limit", pair="XBTUSD", price=37500, type="buy",
                   volume=1.25)
    assert seen["API-Sign"] == ("4/dpxb3iT4tp/ZCVEwSnEsLxx0bqyhLpdfOpc6fn7OR8+UClSV5n9E6aSS8MPtnR"
                                "fp32bAb0nmbRn6H8ndwLUQ==")


def test_kraken_order_and_fee():
    broker, http = kraken(ok({"txid": ["T1"]}))
    fill = broker.submit(usd_order(), Q)
    assert (fill.qty, fill.price, fill.fee) == (0.5, 100, 0.2)
    form = dict(urllib.parse.parse_qsl(sent(http, "AddOrder")[0][3]))
    assert form["pair"] == "XBTUSD" and form["cl_ord_id"] == "tb1" and form["oflags"] == "fciq"
    assert "validate" not in form and form["deadline"].endswith("Z")
    assert broker.balances() == {"BTC/USD": 1.5, "cash": 900}


def test_kraken_dry_run_always_validates_only():
    broker, http = kraken(ok({"descr": {"order": "buy"}}), dry_run=True)
    for side in Side:
        assert broker.submit(usd_order(side=side), Q).latency_ms is None
    forms = [dict(urllib.parse.parse_qsl(c[3])) for c in sent(http, "AddOrder")]
    assert [f["validate"] for f in forms] == ["true", "true"]
    assert broker.balances() is None
    broker, _ = kraken({"error": ["EAPI:Invalid key"]}, dry_run=True)
    with pytest.raises(OrderRejected):
        broker.submit(usd_order(), Q)


def test_kraken_lost_orders():
    broker, http = kraken(NetworkError("timeout"), {"T1": KDONE})
    assert broker.submit(usd_order(), Q).qty == 0.5 and len(sent(http, "AddOrder")) == 1
    with pytest.raises(OrderRejected):
        kraken({"error": ["EService:Unavailable"]})[0].submit(usd_order(), Q)  # never arrived
    other = {"T2": {**KDONE, "cl_ord_id": None}}
    with pytest.raises(OrderUnknown):
        kraken(http_error(502), other)[0].submit(usd_order(), Q)
    with pytest.raises(OrderRejected):
        kraken({"error": ["EOrder:Insufficient funds"]})[0].submit(usd_order(), Q)


# --- Coinbase

PRODUCT = {"base_increment": "0.00000001", "quote_increment": "0.01", "base_min_size": "0.00000001",
           "quote_min_size": "1"}
CDONE = {"order_id": "9", "client_order_id": "tb1", "status": "FILLED", "filled_size": "0.5",
         "average_filled_price": "100", "total_fees": "0.6",
         "last_fill_time": "2026-01-02T15:00:00.123Z"}
P = "/api/v3/brokerage"


def coinbase(create=None, orders=(), preview=None, dry_run=False, secret=None):
    http = FakeHttp({
        ("GET", f"{P}/products/BTC-USD"): PRODUCT, ("POST", f"{P}/orders"): create,
        ("POST", f"{P}/orders/preview"): preview,
        ("GET", f"{P}/orders/historical/9"): {"order": CDONE},
        ("GET", f"{P}/orders/historical/batch"): {"orders": list(orders), "has_next": False},
        ("GET", f"{P}/accounts"): {"has_next": False, "accounts": [
            {"currency": "BTC", "available_balance": {"value": "1"}, "hold": {"value": "0.5"}},
            {"currency": "USD", "available_balance": {"value": "900"}, "hold": {"value": "0"}}]}})
    secret = secret or base64.b64encode(b"s" * 64).decode()
    cfg = Config()
    cfg.crypto_exchange, cfg.universe.crypto = "coinbase", ["BTC/USD"]
    return CoinbaseBroker(cfg, http, "https://x.test", "key", secret, "t", dry_run), http


CREATED = {"success": True, "success_response": {"order_id": "9"}}


def test_coinbase_buys_by_money_and_sells_by_units():
    broker, http = coinbase(CREATED)
    fill = broker.submit(usd_order(), Q)
    assert (fill.qty, fill.price, fill.fee) == (0.5, 100, 0.6)
    broker.submit(usd_order(side=Side.SELL), Q)
    buy, sell = (c[3]["order_configuration"]["market_market_ioc"] for c in posts(http))
    assert list(buy) == ["quote_size"] and float(buy["quote_size"]) == 50.05
    assert list(sell) == ["base_size"] and float(sell["base_size"]) == 0.5
    assert broker.balances() == {"BTC/USD": 1.5, "cash": 900}


def test_coinbase_dry_run_only_previews():
    broker, http = coinbase(preview={"errs": ["PREVIEW_INSUFFICIENT_FUND"]}, dry_run=True)
    broker.submit(usd_order(), Q)
    assert {c[1] for c in posts(http)} == {f"{P}/orders/preview"}
    broker, _ = coinbase(preview={"errs": ["PREVIEW_INVALID_PRODUCT_ID"]}, dry_run=True)
    with pytest.raises(OrderRejected):
        broker.submit(usd_order(), Q)


def test_coinbase_lost_orders():
    broker, http = coinbase(NetworkError("timeout"), [CDONE])
    assert broker.submit(usd_order(), Q).qty == 0.5 and len(posts(http)) == 1
    broker, _ = coinbase(NetworkError("timeout"))
    with pytest.raises(OrderUnknown):
        broker.submit(usd_order(age=0), Q)
    assert broker.lookup(usd_order(age=120)) is None
    refused = {"success": False, "error_response": {"error": "INSUFFICIENT_FUND"}}
    with pytest.raises(OrderRejected):
        coinbase(refused)[0].submit(usd_order(), Q)


@pytest.mark.parametrize("kind", ["ed25519", "ec"])
def test_coinbase_token_verifies(kind):
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import ec, ed25519
    from cryptography.hazmat.primitives.asymmetric.utils import encode_dss_signature

    if kind == "ec":
        private = ec.generate_private_key(ec.SECP256R1())
        secret = private.private_bytes(
            serialization.Encoding.PEM, serialization.PrivateFormat.TraditionalOpenSSL,
            serialization.NoEncryption()).decode().replace("\n", "\\n")
    else:
        private = ed25519.Ed25519PrivateKey.generate()
        secret = base64.b64encode(private.private_bytes_raw()).decode()
    head, claims, sig = JwtSigner("k", secret).token("GET", "h", "/p").split(".")
    raw = base64.urlsafe_b64decode(sig + "==")
    message = f"{head}.{claims}".encode()
    if kind == "ec":
        der = encode_dss_signature(int.from_bytes(raw[:32], "big"), int.from_bytes(raw[32:], "big"))
        private.public_key().verify(der, message, ec.ECDSA(hashes.SHA256()))
    else:
        private.public_key().verify(raw, message)


@pytest.mark.parametrize("venue", ["coinbase", "kraken"])
def test_only_live_mode_can_place_orders(monkeypatch, venue):
    cfg = Config()
    cfg.crypto_exchange, cfg.universe.stock = venue, []
    monkeypatch.setenv(f"{venue.upper()}_API_KEY", "k")
    monkeypatch.setenv(f"{venue.upper()}_API_SECRET", base64.b64encode(b"s" * 64).decode())
    assert build_brokers(cfg, "testnet")[Market.CRYPTO].dry_run is True
    assert build_brokers(cfg, "live")[Market.CRYPTO].dry_run is False
