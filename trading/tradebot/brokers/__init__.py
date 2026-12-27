"""Exchange connections. URLs are fixed here so that config cannot point testnet at live."""

from __future__ import annotations

import os

from ..config import Config
from ..execution import Broker, PaperBroker
from ..http import HttpClient
from ..models import Market
from .alpaca import AlpacaBroker
from .binance import BinanceBroker


class MissingCredentials(Exception):
    pass


ENDPOINTS = {
    "testnet": {
        Market.CRYPTO: ("https://testnet.binance.vision", "BINANCE_TESTNET_API"),
        Market.STOCK: ("https://paper-api.alpaca.markets", "ALPACA_PAPER_API"),
    },
    "live": {
        Market.CRYPTO: ("https://api.binance.com", "BINANCE_API"),
        Market.STOCK: ("https://api.alpaca.markets", "ALPACA_API"),
    },
}


def credentials(prefix: str) -> tuple[str, str]:
    key, secret = os.environ.get(f"{prefix}_KEY", ""), os.environ.get(f"{prefix}_SECRET", "")
    if not key or not secret:
        raise MissingCredentials(f"set {prefix}_KEY and {prefix}_SECRET")
    return key, secret


def build_brokers(cfg: Config, mode: str, http: HttpClient | None = None) -> dict[Market, Broker]:
    if mode not in ENDPOINTS:
        return {m: PaperBroker(cfg) for m in cfg.markets()}
    http = http or HttpClient()
    classes = {Market.CRYPTO: BinanceBroker, Market.STOCK: AlpacaBroker}
    out: dict[Market, Broker] = {}
    for market in cfg.markets():
        url, prefix = ENDPOINTS[mode][market]
        out[market] = classes[market](cfg, http, url, *credentials(prefix), name=(
            f"{'binance' if market is Market.CRYPTO else 'alpaca'}-{mode}"))
    return out
