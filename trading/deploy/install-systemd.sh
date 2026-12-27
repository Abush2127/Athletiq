#!/usr/bin/env bash
# Linux without Docker: runs daily paper trading as a service of the current user.
set -euo pipefail

if [ "$(id -u)" = 0 ]; then
  echo "Run this as your normal user, not root." >&2
  exit 1
fi
app="$(cd "$(dirname "$0")/.." && pwd)"
python="$(command -v python3)"
"$python" -c 'import sys; sys.exit(sys.version_info < (3, 11))' || {
  echo "Python 3.11 or newer is needed; found $("$python" --version)" >&2
  exit 1
}
units="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
mkdir -p "$units"
cat > "$units/tradebot-paper.service" <<UNIT
[Unit]
Description=tradebot paper trading
StartLimitIntervalSec=0

[Service]
WorkingDirectory=$app
Environment=PYTHONUNBUFFERED=1
ExecStart="$python" -m tradebot --config config/daily.toml paper
Restart=always
RestartSec=30

[Install]
WantedBy=default.target
UNIT
if [ "${1:-}" = "--write-only" ]; then exit; fi
loginctl enable-linger   # keep running after logout, and start at boot
systemctl --user daemon-reload
systemctl --user enable tradebot-paper
systemctl --user restart tradebot-paper
echo "Running. Check it with: cd '$app' && python3 -m tradebot status"
