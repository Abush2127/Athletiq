"""Binance Spot. Same code for testnet and live; only the URL and keys differ."""

from __future__ import annotations

import hashlib
import hmac
import time
import urllib.parse
from decimal import ROUND_DOWN, Decimal

from ..config import Config
from ..execution import Broker, OrderRejected, OrderUnknown
from ..http import HttpClient, HttpError, NetworkError
from ..models import Fill, Order, Quote

UNKNOWN_ORDER = -2013
UNKNOWN_OUTCOME = {-1006, -1007}  # "execution status unknown"
TERMINAL = {"FILLED", "CANCELED", "REJECTED", "EXPIRED", "EXPIRED_IN_MATCH"}


class BinanceBroker(Broker):
    recv_window_ms = 5000

    def __init__(self, cfg: Config, http: HttpClient, url: str, key: str, secret: str, name: str):
        self.cfg, self.http, self.url, self.name = cfg, http, url, name
        self._key, self._secret = key, secret
        self._rules: dict[str, dict] = {}
        self._offset_ms: int | None = None

    @staticmethod
    def pair(symbol: str) -> str:
        return symbol.replace("/", "")

    def _signed(self, method: str, path: str, **params):
        if self._offset_ms is None:
            server = self.http.request("GET", f"{self.url}/api/v3/time")["serverTime"]
            self._offset_ms = int(server - time.time() * 1000)
        params |= {"recvWindow": self.recv_window_ms,
                   "timestamp": int(time.time() * 1000) + self._offset_ms}
        query = urllib.parse.urlencode(params)
        sig = hmac.new(self._secret.encode(), query.encode(), hashlib.sha256).hexdigest()
        return self.http.request(method, f"{self.url}{path}?{query}&signature={sig}",
                                 {"X-MBX-APIKEY": self._key})

    def rules(self, symbol: str) -> dict:
        if symbol not in self._rules:
            info = self.http.request(
                "GET", f"{self.url}/api/v3/exchangeInfo?symbol={self.pair(symbol)}")["symbols"][0]
            filters = {f["filterType"]: f for f in info["filters"]}
            lots = [filters[n] for n in ("LOT_SIZE", "MARKET_LOT_SIZE") if n in filters]
            notional = filters.get("NOTIONAL") or filters.get("MIN_NOTIONAL") or {}
            self._rules[symbol] = {
                "base": info["baseAsset"], "quote": info["quoteAsset"],
                "step": max(Decimal(x["stepSize"]) for x in lots),
                "min": max(Decimal(x["minQty"]) for x in lots),
                "max": min(Decimal(x["maxQty"]) for x in lots if Decimal(x["maxQty"]) > 0),
                "min_notional": Decimal(notional.get("minNotional", "0")),
            }
        return self._rules[symbol]

    def submit(self, order: Order, quote: Quote) -> Fill:
        try:
            r = self.rules(order.symbol)
            qty = min(Decimal(repr(order.qty)), r["max"])
            if r["step"]:
                qty = (qty / r["step"]).to_integral_value(ROUND_DOWN) * r["step"]
            if qty <= 0 or qty < r["min"] or qty * Decimal(repr(quote.mid)) < r["min_notional"]:
                raise OrderRejected(f"{qty} is below the exchange minimum")
            if self._offset_ms is None:
                self.balances()  # sync the clock and prove the key works before ordering
        except (HttpError, NetworkError) as exc:
            raise OrderRejected(f"not sent: {exc}") from exc
        started = time.perf_counter()
        try:
            resp = self._signed(
                "POST", "/api/v3/order", symbol=self.pair(order.symbol),
                side=order.side.value.upper(), type="MARKET", quantity=f"{qty:f}",
                newClientOrderId=order.id, newOrderRespType="FULL")
            latency = (time.perf_counter() - started) * 1000
            return self._fill(order, resp, resp.get("fills", []), latency)
        except HttpError as exc:
            if exc.code == -1021:  # clock drifted outside recvWindow: resync next time
                self._offset_ms = None
            if exc.status < 500 and exc.code not in UNKNOWN_OUTCOME:
                raise OrderRejected(str(exc)) from exc
        except NetworkError:
            pass
        # Past recvWindow the exchange can no longer accept the request, so a "no such order"
        # answer after this wait is final.
        time.sleep(self.recv_window_ms / 1000 + 1)
        fill = self.lookup(order)
        if fill is None:
            raise OrderRejected("request was lost; the exchange has no such order")
        return fill

    def lookup(self, order: Order) -> Fill | None:
        pair = self.pair(order.symbol)
        try:
            for _ in range(5):
                state = self._signed("GET", "/api/v3/order", symbol=pair,
                                     origClientOrderId=order.id)
                if state["status"] in TERMINAL:
                    break
                time.sleep(1)
            else:
                raise OrderUnknown(f"order {order.id} is still {state['status']}")
            if float(state["executedQty"]) == 0:
                return None
            fills = self._signed("GET", "/api/v3/myTrades", symbol=pair, orderId=state["orderId"])
            return self._fill(order, state, fills, None)
        except HttpError as exc:
            if exc.code == UNKNOWN_ORDER:
                if time.time() - order.created < self.recv_window_ms / 1000:
                    raise OrderUnknown("too soon to rule the order out") from exc
                return None
            raise OrderUnknown(str(exc)) from exc
        except NetworkError as exc:
            raise OrderUnknown(str(exc)) from exc

    def _fill(self, order: Order, resp: dict, fills: list[dict], latency: float | None) -> Fill:
        qty, spent = float(resp["executedQty"]), float(resp["cummulativeQuoteQty"])
        if qty <= 0:
            raise OrderRejected(f"nothing filled ({resp['status']})")
        price, rules = spent / qty, self.rules(order.symbol)
        fee = base_fee = 0.0
        for f in fills:
            amount = float(f["commission"])
            if f["commissionAsset"] == rules["quote"]:
                fee += amount
            elif f["commissionAsset"] == rules["base"]:
                base_fee += amount
            else:  # paid in BNB: not taken from this cash pool, so charge the configured rate
                fee += float(f["qty"]) * float(f["price"]) * self.cfg.fee_bps(order.market) / 1e4
        ts = resp.get("transactTime") or resp.get("time") or time.time() * 1000
        return Fill(order.id, order.symbol, order.market, order.side, qty, price, ts / 1000,
                    self.name, fee, base_fee, latency)

    def balances(self) -> dict[str, float]:
        """Units by symbol, plus the quote currency under its own name."""
        account = self._signed("GET", "/api/v3/account", omitZeroBalances="true")
        held = {b["asset"]: float(b["free"]) + float(b["locked"]) for b in account["balances"]}
        out = {s: held.get(s.split("/")[0], 0.0) for s in self.cfg.universe.crypto}
        out["cash"] = held.get(self.cfg.universe.crypto[0].split("/")[1], 0.0)
        return out
