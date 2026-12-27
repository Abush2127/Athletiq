"""Exchange connections. URLs are fixed here so that config cannot point testnet at live."""

from __future__ import annotations

import os

from ..config import Config
from ..execution import Broker, PaperBroker
from ..http import HttpClient
from ..models import Market
from .alpaca import AlpacaBroker
from .binance import BinanceBroker
from .coinbase import CoinbaseBroker
from .kraken import KrakenBroker


class MissingCredentials(Exception):
    pass


# mode -> venue -> (URL, name prefix of the key variables)
ENDPOINTS = {
    "testnet": {
        "binance": ("https://testnet.binance.vision", "BINANCE_TESTNET_API"),
        "alpaca": ("https://paper-api.alpaca.markets", "ALPACA_PAPER_API"),
        # No usable testnet: real hosts and keys, in dry-run mode that cannot place orders.
        "coinbase": ("https://api.coinbase.com", "COINBASE_API"),
        "kraken": ("https://api.kraken.com", "KRAKEN_API"),
    },
    "live": {
        "binance": ("https://api.binance.com", "BINANCE_API"),
        "alpaca": ("https://api.alpaca.markets", "ALPACA_API"),
        "coinbase": ("https://api.coinbase.com", "COINBASE_API"),
        "kraken": ("https://api.kraken.com", "KRAKEN_API"),
    },
}
CLASSES = {"binance": BinanceBroker, "alpaca": AlpacaBroker, "coinbase": CoinbaseBroker,
           "kraken": KrakenBroker}


def credentials(prefix: str) -> tuple[str, str]:
    key, secret = os.environ.get(f"{prefix}_KEY", ""), os.environ.get(f"{prefix}_SECRET", "")
    if not key or not secret:
        raise MissingCredentials(f"set {prefix}_KEY and {prefix}_SECRET")
    return key, secret


def build_brokers(cfg: Config, mode: str, http: HttpClient | None = None) -> dict[Market, Broker]:
    if mode not in ENDPOINTS:
        return {m: PaperBroker(cfg) for m in cfg.markets()}
    http = http or HttpClient()
    out: dict[Market, Broker] = {}
    for market in cfg.markets():
        venue = cfg.crypto_exchange if market is Market.CRYPTO else "alpaca"
        url, prefix = ENDPOINTS[mode][venue]
        cls = CLASSES[venue]
        extra = {} if cls.verified_by_testnet else {"dry_run": mode != "live"}
        try:
            out[market] = cls(cfg, http, url, *credentials(prefix), name=f"{venue}-{mode}", **extra)
        except ValueError as exc:  # key in the wrong format
            raise MissingCredentials(f"{prefix}_SECRET is not usable: {exc}") from None
    return out
