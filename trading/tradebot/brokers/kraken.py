"""Kraken Spot. Kraken has no spot testnet, so `dry_run` asks it to validate orders only."""

from __future__ import annotations

import base64
import hashlib
import hmac
import time
import urllib.parse
from datetime import UTC, datetime, timedelta
from decimal import ROUND_DOWN, Decimal

from ..config import Config
from ..data.providers import DataError, kraken_pair
from ..execution import Broker, OrderRejected, OrderUnknown, PaperBroker
from ..http import HttpClient, HttpError, NetworkError
from ..models import Fill, Order, Quote

TERMINAL = {"closed", "canceled", "expired"}
# Kraken answers 200 with an error list. These say nothing about whether the order got in.
UNCLEAR = ("EService:", "EGeneral:Internal error", "EGeneral:Unknown")


class KrakenError(DataError):
    @property
    def unclear(self) -> bool:
        return any(e in str(self) for e in UNCLEAR)


class KrakenBroker(Broker):
    deadline_seconds = 10
    verified_by_testnet = False

    def __init__(self, cfg: Config, http: HttpClient, url: str, key: str, secret: str, name: str,
                 dry_run: bool = False):
        self.cfg, self.http, self.url, self.name = cfg, http, url, name
        self.dry_run, self._paper = dry_run, PaperBroker(cfg, name)
        self._key, self._secret = key, base64.b64decode(secret)
        self._nonce = 0
        self._rules: dict[str, dict] = {}

    @staticmethod
    def _result(resp: dict):
        if resp.get("error"):
            raise KrakenError(f"kraken: {', '.join(resp['error'])}")
        return resp["result"]

    def _private(self, method: str, **params):
        path = f"/0/private/{method}"
        self._nonce = max(self._nonce + 1, time.time_ns() // 1000)
        body = urllib.parse.urlencode({"nonce": self._nonce, **params})
        digest = hashlib.sha256(f"{self._nonce}{body}".encode()).digest()
        sig = hmac.new(self._secret, path.encode() + digest, hashlib.sha512).digest()
        return self._result(self.http.request("POST", f"{self.url}{path}", {
            "API-Key": self._key, "API-Sign": base64.b64encode(sig).decode()}, body))

    def rules(self, symbol: str) -> dict:
        if symbol not in self._rules:
            found = self._result(self.http.request(
                "GET", f"{self.url}/0/public/AssetPairs?pair={kraken_pair(symbol)}"))
            self._rules[symbol] = next(iter(found.values()))
        return self._rules[symbol]

    def _place(self, order: Order, qty: Decimal) -> dict:
        """The only place an order is sent."""
        expires = datetime.now(UTC) + timedelta(seconds=self.deadline_seconds)
        return self._private(
            "AddOrder", pair=kraken_pair(order.symbol), type=order.side.value,
            ordertype="market", volume=f"{qty:f}", oflags="fciq", cl_ord_id=order.id,
            deadline=expires.isoformat(timespec="milliseconds").replace("+00:00", "Z"),
            **({"validate": "true"} if self.dry_run else {}))

    def submit(self, order: Order, quote: Quote) -> Fill:
        try:
            r = self.rules(order.symbol)
        except (HttpError, NetworkError, DataError) as exc:
            raise OrderRejected(f"not sent: {exc}") from exc
        qty = Decimal(repr(order.qty)).quantize(Decimal(1).scaleb(-r["lot_decimals"]), ROUND_DOWN)
        if qty < Decimal(r["ordermin"]) or qty * Decimal(repr(quote.mid)) < Decimal(
                r.get("costmin", "0")):
            raise OrderRejected(f"{qty} is below the exchange minimum")
        started = time.perf_counter()
        try:
            result = self._place(order, qty)
        except KrakenError as exc:
            if self.dry_run and "Insufficient funds" in str(exc):
                return self._paper.submit(order, quote)  # well formed; the account is just empty
            if self.dry_run or not exc.unclear:
                raise OrderRejected(str(exc)) from exc
            return self._after_loss(order)
        except (HttpError, NetworkError) as exc:
            if self.dry_run or (isinstance(exc, HttpError) and exc.status < 500):
                raise OrderRejected(str(exc)) from exc
            return self._after_loss(order)
        if self.dry_run:
            return self._paper.submit(order, quote)
        txid = result["txid"][0]
        state = self._settle(lambda: self._private("QueryOrders", txid=txid).get(txid))
        fill = self._fill(order, state, (time.perf_counter() - started) * 1000)
        if fill is None:
            raise OrderRejected(f"nothing filled ({state['status']})")
        return fill

    def _after_loss(self, order: Order) -> Fill:
        # Past its deadline the order can no longer be accepted, so "not found" is final.
        time.sleep(self.deadline_seconds + 2)
        fill = self.lookup(order)
        if fill is None:
            raise OrderRejected("request was lost; the exchange has no such order")
        return fill

    def _settle(self, read) -> dict:
        try:
            for _ in range(20):
                state = read()
                if state and state["status"] in TERMINAL:
                    return state
                time.sleep(0.5)
        except (HttpError, NetworkError, DataError) as exc:
            raise OrderUnknown(str(exc)) from exc
        raise OrderUnknown("the order has not reached a final status")

    def _find(self, order: Order) -> dict | None:
        found = {**self._private("OpenOrders", cl_ord_id=order.id)["open"],
                 **self._private("ClosedOrders", cl_ord_id=order.id,
                                 start=int(order.created) - 60)["closed"]}
        for state in found.values():
            if state.get("cl_ord_id") == order.id:
                return state
        if any(not s.get("cl_ord_id") for s in found.values()):
            raise OrderUnknown("kraken returned orders without client ids; check by hand")
        return None

    def lookup(self, order: Order) -> Fill | None:
        if self.dry_run:
            return None
        try:
            if self._find(order) is None:
                if time.time() - order.created < self.deadline_seconds:
                    raise OrderUnknown("too soon to rule the order out")
                return None
        except (HttpError, NetworkError, DataError) as exc:
            raise OrderUnknown(str(exc)) from exc
        return self._fill(order, self._settle(lambda: self._find(order)), None)

    def _fill(self, order: Order, state: dict, latency: float | None) -> Fill | None:
        qty = float(state["vol_exec"])
        if qty <= 0:
            return None
        # oflags=fciq makes Kraken charge the fee in the quote currency.
        return Fill(order.id, order.symbol, order.market, order.side, qty,
                    float(state["cost"]) / qty, float(state.get("closetm") or time.time()),
                    self.name, float(state["fee"]), 0.0, latency)

    def balances(self) -> dict[str, float] | None:
        if self.dry_run:
            return None
        held = self._private("Balance")

        def total(code: str, plain: str) -> float:
            # ".F" is the same asset held in Kraken's auto-earn balance, still tradable.
            return float(held.get(code, 0)) + float(held.get(f"{plain}.F", 0))

        out = {}
        for s in self.cfg.universe.crypto:
            base, quote = kraken_pair(s, "/").split("/")
            out[s] = total(self.rules(s)["base"], base)
            out["cash"] = total(self.rules(s)["quote"], quote)
        return out
