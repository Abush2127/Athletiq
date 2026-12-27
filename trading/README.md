# tradebot

A Python trading system for US stocks and crypto. Five signal engines feed a router, which
sends risk-checked orders to one execution layer. It is separate from the Forma web app in the
rest of this repository and has no runtime dependencies beyond Python 3.11+, except `cryptography` if you trade on Coinbase.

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

BTC, ETH and SOL against USD, hourly bars from Coinbase, 730 days to 27 December 2026, default
settings, each run charged that exchange's configured taker fee:

| Exchange | Fee | Return | Trades | Profit factor | Fees paid on $50,000 |
|---|---|---|---|---|---|
| Kraken | 0.40% | **-14.1%** | 133 | 0.33 | $4,910 |
| Coinbase | 1.20% | **-15.3%** | 69 | 0.17 | $7,554 |

Both runs hit the 15% drawdown limit and halted partway through, so **both fail the live gate**.
Buy and hold lost 55% over the same period, but the bot's smaller loss comes mostly from holding
little and then sitting in cash after the halt, not from good signals. Stocks, whale tracking and
arbitrage have not been backtested on real data.

### Daily bars: loses far less, still not proven

`config/daily.toml` runs the same engines on daily bars with a higher entry bar and wider stops.
`research/trend.py` picked it from 54 settings on 2017-2022 prices only. BTC, ETH and SOL, with
Kraken fees and slippage:

| Period | Role | Return | Trades | Max drawdown | Edge over holding, per year |
|---|---|---|---|---|---|
| 2017-2022 | used to choose | +16.9% | 72 | 2.1% | +1.5% (t 1.9) |
| 2023-2024 | check | +9.2% | 41 | 3.2% | +0.4% (t 0.2) |
| 2025-2026 | final test, run once | **-2.0%** | 36 | 4.6% | -0.6% (t -0.5) |

"Edge over holding" is the return left after removing what the same average market exposure would
have earned. None of the three is statistically different from zero. The final test has now been
used: **tuning further and re-running it on 2025-2026 would prove nothing.** Only prices that do
not exist yet, meaning paper trading, can test this fairly. Holding just BTC, ETH and SOL also
flatters every row, because we know today that these coins survived.

Fees are why hourly bars fail: over 2021-2022 with the drawdown halt off, the hourly settings
made 10% with no costs and lost 62% with Kraken's.

## Choosing the crypto exchange

Set `crypto_exchange` in the config. It decides both where prices come from and where orders go.

| | Kraken (default) | Coinbase | Binance |
|---|---|---|---|
| Pairs | USD | USD | USDT; also set `venues` to include only exchanges you can reach |
| Extra install | none | `pip install ".[coinbase]"` | none |
| Step 2 below uses | real API, **checks orders only** | real API, **checks orders only** | testnet with simulated money |

The fees in `[costs.venue_fee_bps]` are assumed entry-tier rates. Check your own tier and change
them before trusting a backtest.

Neither Kraken nor Coinbase offers a spot testnet that fills orders. For them, step 2 sends every
order in the exchange's check-only mode (Kraken `validate`, Coinbase order preview) and simulates
the fill. That proves the keys, signing and order format, **not real fills**. So the first `live`
start first buys and sells about $30 of one coin with real money, and stops if the
fills or balances do not match.

Decentralised exchanges are not supported. They need a wallet's private key on the machine, plus
handling for gas, token approvals and front-running.

## From paper to live

| Step | Command | Needs |
|---|---|---|
| 1. Real history | `python -m tradebot fetch --days 730` then `backtest` | Alpaca paper keys for stocks; crypto needs none |
| 2. Testnet or order checks, 10 passes in a row | `python -m tradebot testnet` | Keys for your crypto exchange, and Alpaca paper keys with the US market open for stocks |
| 3. Paper trading, 72 error-free hours (30 days with `daily.toml`) | `python -m tradebot paper` | Alpaca paper keys (for stock prices) |
| 4. See what is still missing | `python -m tradebot gate` | |
| 5. Real money | `python -m tradebot live` | All checks passed, live keys, `TRADEBOT_LIVE_CONFIRM` |

Key names are in `.env.example`; export them in your shell. To run without stocks, set
`stock = []` in the config and no Alpaca keys are needed. Use your own settings with
`python -m tradebot --config config/default.toml ...`.

Evidence belongs to one exact config and version of the code. **Changing either locks live
trading again.** The backtest must also be profitable, with enough trades and an acceptable
drawdown (`[gate]` in the config). Its latest two years must be profitable on their own, on prices
less than two weeks old. The lock prevents accidents; it is not a security control.

Create live keys without withdrawal permission and with an IP allowlist.

## Keep paper trading running for months

This runs `config/daily.toml` with pretend money. It needs no keys, restarts after a crash or
reboot, and keeps its positions. The computer must stay on and must not go to sleep.

**Windows, Mac or Linux with Docker.** From the `trading` folder:

```bash
docker compose -f deploy/compose.yaml up -d --build                               # start or update
docker compose -f deploy/compose.yaml exec bot python -m tradebot --runs /runs status
docker compose -f deploy/compose.yaml logs --tail 20
docker compose -f deploy/compose.yaml down                                        # stop; keeps results
```

On Windows and Mac, also set Docker Desktop to start when you sign in. **`down -v` deletes the
results.**

**Linux with systemd, no Docker.** `./deploy/install-systemd.sh`, then `python3 -m tradebot status`,
`journalctl --user -u tradebot-paper -n 20`, and `systemctl --user stop tradebot-paper`.

The dashboard is at http://127.0.0.1:8787, on that computer only. It has no password, so do not
expose it to a network. Nothing notifies you if the bot stops, so run `status` now and then.

**Leave the code and config alone during the trial.** Changing either keeps the positions but
resets the paper-trading hours counted towards the live gate.

## The six modules

| Module | Looks at | Limits |
|---|---|---|
| Order flow | Aggressive buying vs selling, abnormal volume | Stocks have no aggressor data, so it is estimated at half confidence. "Institutional" is inferred from size |
| Momentum | Trend, acceleration, breakouts | |
| Volatility | Volatility regime, stretched-price reversals | Mostly neutral; its regime reading also blocks entries |
| Whale tracking | Large prints on the exchange tape | Sees exchange trades, not wallets. Coverage starts short on busy pairs and builds up |
| Arbitrage | Coinbase and Kraken prices (Binance optional), net of fees | **Detects only.** It never trades both legs. Crypto only |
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

- If you use USDT pairs, USDT is counted as one US dollar.
- Binance is not available everywhere, including the US, and answers HTTP 451 where it is blocked.
- Kraken serves only its latest 720 bars, so `fetch` downloads Coinbase history for it.
- Coinbase and Kraken candles have no aggressor data, so order flow is estimated there, as it is for stocks.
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
