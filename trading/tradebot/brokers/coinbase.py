"""Coinbase Advanced Trade.

Its sandbox only returns canned answers, so `dry_run` uses the real order-preview endpoint:
Coinbase checks the order against the real account and places nothing.
"""

from __future__ import annotations

import base64
import json
import secrets
import time
import urllib.parse
from datetime import UTC, datetime
from decimal import ROUND_DOWN, Decimal

from ..config import Config
from ..execution import Broker, OrderRejected, OrderUnknown, PaperBroker
from ..http import HttpClient, HttpError, NetworkError
from ..models import Fill, Order, Quote, Side

API = "/api/v3/brokerage"
TERMINAL = {"FILLED", "CANCELLED", "EXPIRED", "FAILED"}


def _b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


class JwtSigner:
    """Signs requests with a Coinbase API key: Ed25519 (base64) or ECDSA P-256 (PEM)."""

    def __init__(self, key: str, secret: str):
        try:
            from cryptography.hazmat.primitives import serialization
            from cryptography.hazmat.primitives.asymmetric import ec, ed25519
        except ImportError:
            raise ValueError('Coinbase orders need: pip install "cryptography>=42"') from None
        self.key, self._ec = key, ec
        secret = secret.replace("\\n", "\n").strip()  # .env files often escape PEM newlines
        if secret.startswith("-----BEGIN"):
            self._private = serialization.load_pem_private_key(secret.encode(), None)
        else:
            self._private = ed25519.Ed25519PrivateKey.from_private_bytes(
                base64.b64decode(secret)[:32])
        self.alg = "EdDSA" if isinstance(self._private, ed25519.Ed25519PrivateKey) else "ES256"

    def _sign(self, message: bytes) -> bytes:
        if self.alg == "EdDSA":
            return self._private.sign(message)
        from cryptography.hazmat.primitives.asymmetric.utils import decode_dss_signature
        from cryptography.hazmat.primitives.hashes import SHA256
        r, s = decode_dss_signature(self._private.sign(message, self._ec.ECDSA(SHA256())))
        return r.to_bytes(32, "big") + s.to_bytes(32, "big")

    def token(self, method: str, host: str, path: str) -> str:
        now = int(time.time())
        head = {"alg": self.alg, "typ": "JWT", "kid": self.key, "nonce": secrets.token_hex()}
        claims = {"sub": self.key, "iss": "cdp", "nbf": now, "exp": now + 120,
                  "uri": f"{method} {host}{path}"}
        body = ".".join(_b64(json.dumps(p, separators=(",", ":")).encode()) for p in (head, claims))
        return f"{body}.{_b64(self._sign(body.encode()))}"


class CoinbaseBroker(Broker):
    give_up_after = 60.0
    verified_by_testnet = False

    def __init__(self, cfg: Config, http: HttpClient, url: str, key: str, secret: str, name: str,
                 dry_run: bool = False):
        self.cfg, self.http, self.url, self.name = cfg, http, url, name
        self.dry_run, self._paper = dry_run, PaperBroker(cfg, name)
        self._signer = JwtSigner(key, secret)
        self._rules: dict[str, dict] = {}

    def _call(self, method: str, path: str, body=None, **query):
        host = urllib.parse.urlsplit(self.url).netloc
        token = self._signer.token(method, host, API + path)  # signed without the query
        q = f"?{urllib.parse.urlencode(query)}" if query else ""
        return self.http.request(method, f"{self.url}{API}{path}{q}",
                                 {"Authorization": f"Bearer {token}"}, body)

    @staticmethod
    def product(symbol: str) -> str:
        return symbol.replace("/", "-")

    def rules(self, symbol: str) -> dict:
        if symbol not in self._rules:
            self._rules[symbol] = self._call("GET", f"/products/{self.product(symbol)}")
        return self._rules[symbol]

    def _body(self, order: Order, quote: Quote) -> dict:
        r = self.rules(order.symbol)

        def step(value: float, field: str) -> Decimal:
            inc = Decimal(r[field])
            return (Decimal(repr(value)) / inc).to_integral_value(ROUND_DOWN) * inc

        base = step(order.qty, "base_increment")
        spend = step(order.qty * quote.ask, "quote_increment")
        if base < Decimal(r["base_min_size"]) or spend < Decimal(r["quote_min_size"]):
            raise OrderRejected(f"{base} is below the exchange minimum")
        # Coinbase sizes market buys by money spent and market sells by units sold.
        size = ({"quote_size": f"{spend:f}"} if order.side is Side.BUY
                else {"base_size": f"{base:f}"})
        return {"product_id": self.product(order.symbol), "side": order.side.value.upper(),
                "order_configuration": {"market_market_ioc": size}}

    def submit(self, order: Order, quote: Quote) -> Fill:
        try:
            body = self._body(order, quote)
        except (HttpError, NetworkError) as exc:
            raise OrderRejected(f"not sent: {exc}") from exc
        if self.dry_run:
            return self._preview(order, quote, body)
        started = time.perf_counter()
        try:
            resp = self._call("POST", "/orders", {**body, "client_order_id": order.id})
        except HttpError as exc:
            if exc.status < 500:
                raise OrderRejected(str(exc)) from exc
            resp = None
        except NetworkError:
            resp = None
        if resp and not resp.get("success"):
            error = (resp.get("error_response") or {}).get("error") or resp.get("failure_reason")
            if error and "UNKNOWN" not in str(error):
                raise OrderRejected(str(error))
            resp = None
        if resp:
            state = self._settle(resp["success_response"]["order_id"])
        else:
            state = self._settle(self._find_after_loss(order)["order_id"])
        fill = self._fill(order, state, (time.perf_counter() - started) * 1000)
        if fill is None:
            raise OrderRejected(f"nothing filled ({state['status']})")
        return fill

    def _preview(self, order: Order, quote: Quote, body: dict) -> Fill:
        try:
            errors = self._call("POST", "/orders/preview", body).get("errs") or []
        except (HttpError, NetworkError) as exc:
            raise OrderRejected(str(exc)) from exc
        # An empty account is fine for a dry run: the order itself was well formed.
        if real := [str(e) for e in errors if "INSUFFICIENT_FUND" not in str(e)]:
            raise OrderRejected(", ".join(real))
        return self._paper.submit(order, quote)

    def _find(self, order: Order) -> dict | None:
        since = datetime.fromtimestamp(order.created - 60, UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
        page = self._call("GET", "/orders/historical/batch", start_date=since, limit=250,
                          product_ids=self.product(order.symbol))
        found = next((o for o in page["orders"] if o["client_order_id"] == order.id), None)
        if found is None and page.get("has_next"):
            raise OrderUnknown("too many recent orders to search; check by hand")
        return found

    def _find_after_loss(self, order: Order) -> dict:
        """Requests carry no expiry, so not finding the order yet proves nothing."""
        try:
            for _ in range(5):
                time.sleep(1)
                if state := self._find(order):
                    return state
        except (HttpError, NetworkError) as exc:
            raise OrderUnknown(str(exc)) from exc
        raise OrderUnknown(f"no confirmation for order {order.id}")

    def _settle(self, order_id: str) -> dict:
        try:
            for _ in range(20):
                state = self._call("GET", f"/orders/historical/{order_id}")["order"]
                if state["status"] in TERMINAL:
                    return state
                time.sleep(0.5)
        except (HttpError, NetworkError) as exc:
            raise OrderUnknown(str(exc)) from exc
        raise OrderUnknown(f"order {order_id} has not reached a final status")

    def lookup(self, order: Order) -> Fill | None:
        if self.dry_run:
            return None
        try:
            state = self._find(order)
        except (HttpError, NetworkError) as exc:
            raise OrderUnknown(str(exc)) from exc
        if state is None:
            if time.time() - order.created < self.give_up_after:
                raise OrderUnknown("too soon to rule the order out")
            return None
        return self._fill(order, self._settle(state["order_id"]), None)

    def _fill(self, order: Order, state: dict, latency: float | None) -> Fill | None:
        qty = float(state.get("filled_size") or 0)
        if qty <= 0:
            return None
        when = state.get("last_fill_time")
        ts = datetime.fromisoformat(when).timestamp() if when else time.time()
        return Fill(order.id, order.symbol, order.market, order.side, qty,
                    float(state["average_filled_price"]), ts, self.name,
                    float(state["total_fees"] or 0), 0.0, latency)

    def balances(self) -> dict[str, float] | None:
        if self.dry_run:
            return None
        held: dict[str, float] = {}
        query = {"limit": 250}
        while True:
            page = self._call("GET", "/accounts", **query)
            for a in page["accounts"]:
                parts = [(a.get(k) or {}).get("value") for k in ("available_balance", "hold")]
                held[a["currency"]] = held.get(a["currency"], 0.0) + sum(
                    float(v or 0) for v in parts)
            if not page.get("has_next"):
                break
            query["cursor"] = page["cursor"]
        out = {s: held.get(s.split("/")[0], 0.0) for s in self.cfg.universe.crypto}
        out["cash"] = held.get(self.cfg.universe.crypto[0].split("/")[1], 0.0)
        return out
