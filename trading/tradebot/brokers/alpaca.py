"""Alpaca US stocks. Same code for the paper account and live; only URL and keys differ."""

from __future__ import annotations

import time
import urllib.parse
from datetime import datetime
from decimal import ROUND_DOWN, Decimal

from ..config import Config
from ..execution import Broker, OrderRejected, OrderUnknown
from ..http import HttpClient, HttpError, NetworkError
from ..models import Fill, Order, Quote

TERMINAL = {"filled", "canceled", "expired", "rejected", "replaced"}


class AlpacaBroker(Broker):
    fill_timeout, poll, give_up_after = 20.0, 0.5, 60.0

    def __init__(self, cfg: Config, http: HttpClient, url: str, key: str, secret: str, name: str):
        self.cfg, self.http, self.url, self.name = cfg, http, url, name
        self._headers = {"APCA-API-KEY-ID": key, "APCA-API-SECRET-KEY": secret}

    def _call(self, method: str, path: str, body=None):
        return self.http.request(method, f"{self.url}/v2{path}", self._headers, body)

    def is_open(self) -> bool:
        return bool(self._call("GET", "/clock")["is_open"])

    def submit(self, order: Order, quote: Quote) -> Fill:
        qty = Decimal(repr(order.qty)).quantize(Decimal("0.000001"), ROUND_DOWN)
        if qty <= 0:
            raise OrderRejected("quantity rounds to zero")
        started = time.perf_counter()
        try:
            state = self._call("POST", "/orders", {
                "symbol": order.symbol, "qty": f"{qty:f}", "side": order.side.value,
                "type": "market", "time_in_force": "day", "client_order_id": order.id,
            })
        except HttpError as exc:
            if exc.status < 500:
                raise OrderRejected(str(exc)) from exc
            state = self._find_after_loss(order)
        except NetworkError:
            state = self._find_after_loss(order)
        state = self._settle(state)
        fill = self._fill(order, state, (time.perf_counter() - started) * 1000)
        if fill is None:
            raise OrderRejected(f"nothing filled ({state['status']})")
        return fill

    def _find_after_loss(self, order: Order) -> dict:
        """The submit got no clear answer. There is no expiry on the request, so failing to
        find the order does not prove it will never arrive: report that as unknown."""
        for _ in range(5):
            time.sleep(1)
            if state := self._find(order):
                return state
        raise OrderUnknown(f"no confirmation for order {order.id}")

    def _find(self, order: Order) -> dict | None:
        query = urllib.parse.urlencode({"client_order_id": order.id})
        try:
            return self._call("GET", f"/orders:by_client_order_id?{query}")
        except HttpError as exc:
            if exc.status == 404:
                return None
            raise OrderUnknown(str(exc)) from exc
        except NetworkError as exc:
            raise OrderUnknown(str(exc)) from exc

    def _settle(self, state: dict) -> dict:
        """Wait for a final status, cancelling whatever is unfilled at the timeout."""
        deadline, cancelled = time.monotonic() + self.fill_timeout, False
        try:
            while state["status"] not in TERMINAL:
                if time.monotonic() > deadline:
                    if cancelled:
                        raise OrderUnknown(f"order {state['id']} is stuck in {state['status']}")
                    try:
                        self._call("DELETE", f"/orders/{state['id']}")
                    except HttpError as exc:
                        if exc.status != 422:  # 422: already final, the next read shows it
                            raise
                    cancelled, deadline = True, time.monotonic() + self.fill_timeout
                time.sleep(self.poll)
                state = self._call("GET", f"/orders/{state['id']}")
        except (HttpError, NetworkError) as exc:
            raise OrderUnknown(str(exc)) from exc
        return state

    def lookup(self, order: Order) -> Fill | None:
        state = self._find(order)
        if state is None:
            if time.time() - order.created < self.give_up_after:
                raise OrderUnknown("too soon to rule the order out")
            return None
        return self._fill(order, self._settle(state), None)

    def _fill(self, order: Order, state: dict, latency: float | None) -> Fill | None:
        qty = float(state.get("filled_qty") or 0)
        if qty <= 0:
            return None
        when = state.get("filled_at")
        ts = datetime.fromisoformat(when).timestamp() if when else time.time()
        # Alpaca charges no commission; small regulatory fees on sells are not in this response.
        return Fill(order.id, order.symbol, order.market, order.side, qty,
                    float(state["filled_avg_price"]), ts, self.name, 0.0, 0.0, latency)

    def balances(self) -> dict[str, float]:
        held = {p["symbol"]: float(p["qty"]) for p in self._call("GET", "/positions")}
        out = {s: held.get(s, 0.0) for s in self.cfg.universe.stock}
        out["cash"] = float(self._call("GET", "/account")["cash"])
        return out
