# tradebot

A Python trading system for US stocks and crypto. Five signal engines feed a router, which
sends risk-checked orders to one execution layer. It is separate from the Forma web app in the
rest of this repository and has no runtime dependencies beyond Python 3.11+.

**No strategy here has been shown to be profitable.** The settings are untuned starting points.
Live trading can lose money, and it stays locked until the checks below pass.

## Try it offline

```bash
cd trading
python -m tradebot demo                   # paper trades generated prices, dashboard on :8787
python -m tradebot backtest --synthetic   # a year of generated prices in a few seconds
```

Generated prices contain trends by design, so profits on them mean nothing.

## Result so far on real prices

BTC, ETH and SOL hourly bars from Coinbase, 730 days to 27 December 2026, default settings:
**-13.7%**, 484 trades, profit factor 0.69. The 15% drawdown limit halted it partway through.
Buy and hold lost 55% over the same period, but the bot's smaller loss comes mostly from holding
little and then sitting in cash after the halt, not from good signals. This fails the live gate.
Stocks, whale tracking and arbitrage have not been backtested on real data.

## From paper to live

| Step | Command | Needs |
|---|---|---|
| 1. Real history | `python -m tradebot fetch --days 730` then `backtest` | Alpaca paper keys for stocks; crypto needs none |
| 2. Testnet, 10 passes in a row | `python -m tradebot testnet` | Binance testnet and Alpaca paper keys, US market open |
| 3. Paper trading, 72 error-free hours | `python -m tradebot paper` | Alpaca paper keys (for stock prices) |
| 4. See what is still missing | `python -m tradebot gate` | |
| 5. Real money | `python -m tradebot live` | All checks passed, live keys, `TRADEBOT_LIVE_CONFIRM` |

Key names are in `.env.example`; export them in your shell. To run without stocks, set
`stock = []` in the config and no Alpaca keys are needed. Use your own settings with
`python -m tradebot --config config/default.toml ...`.

Evidence belongs to one exact config and version of the code. **Changing either locks live
trading again.** The backtest must also be profitable, with enough trades and an acceptable
drawdown (`[gate]` in the config). The lock prevents accidents; it is not a security control.

Create live keys without withdrawal permission and with an IP allowlist.

## The six modules

| Module | Looks at | Limits |
|---|---|---|
| Order flow | Aggressive buying vs selling, abnormal volume | Stocks have no aggressor data, so it is estimated at half confidence. "Institutional" is inferred from size |
| Momentum | Trend, acceleration, breakouts | |
| Volatility | Volatility regime, stretched-price reversals | Mostly neutral; its regime reading also blocks entries |
| Whale tracking | Large prints on the exchange tape | Sees exchange trades, not wallets. Coverage starts short on busy pairs and builds up |
| Arbitrage | Binance, Coinbase and Kraken prices, net of fees | **Detects only.** It never trades both legs. Crypto only |
| Router | Weighted vote, agreement, spread, staleness, cooldown | |

An engine with no data abstains instead of voting neutral.

## How it behaves

- **Long only, no leverage, one entry per position.**
- **Sizing:** each trade risks 0.5% of equity at its stop, capped by position, market, total
  exposure and cash limits.
- **Stops** trail at 2.5x ATR. They are watched by the bot, not placed at the exchange. If the
  bot, network or data feed is down, **nothing is protecting open positions.**
- **Daily loss limit** blocks new entries until the next UTC day. **Max drawdown** closes
  everything and halts until `python -m tradebot reset-halt <mode>`.
- **Lost order responses** are never blindly retried. The bot asks the exchange what happened,
  and sends nothing else until it knows, including after a restart.
- **Every testnet/live cycle** checks that the account still covers the bot's books. A mismatch
  blocks new entries.

## Backtest assumptions

Decisions at a bar's close fill at the next bar's open, with fees, spread and slippage. Stops
fill at the stop, or at the open if price gapped past it. Not modelled: market impact, partial
fills, dividends, delistings and Alpaca's regulatory fees. Downloaded history has bars only, so
**whale tracking and arbitrage are not tested by a real-data backtest**, and the output says so.

## Good to know

- USDT is counted as one US dollar.
- Binance's main exchange is not available everywhere, including the US, and answers HTTP 451
  from blocked regions. For data, set `crypto_source = "coinbase"` and drop `"binance"` from
  `venues`. **Crypto orders (testnet and live) still go only to Binance**, so where it is blocked
  you can backtest and paper trade crypto but not go further without adding another broker.
- Coinbase candles have no aggressor data, so order flow is estimated there, as it is for stocks.
- The free Alpaca feed (`iex`) covers a small part of US volume, so volume signals are rougher.
- State lives in `runs/`. Deleting `runs/live` makes the bot forget positions it holds.

## Development

```bash
pip install -e ".[dev]"
pytest
ruff check .
```

`tradebot/engine.py` is the core loop, shared by `backtest.py` and `runner.py`. To add an
engine: subclass `SignalEngine`, register it in `engines/__init__.py`, and add its settings to
`config.py` and `config/default.toml`.
