#!/bin/zsh
# Double-click to open Hand frame. For tests: NO_OPEN=1 opens nothing, PORT=5130 changes the port.
cd "$(dirname "$0")" || exit 1
say_() { print -P "%F{green}●%f $1"; }
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$PATH"
command -v node >/dev/null || { echo "Hand frame needs Node.js. Get it from https://nodejs.org, then open this again."; read -k1; exit 1; }
[ -d node_modules/vite ] || { say_ "First time: installing (about a minute)"; npm install --no-audit --no-fund || { echo "Installing failed. Check the internet connection and open this again."; read -k1; exit 1; }; }
node tools/setup.mjs || { read -k1; exit 1; }
PORT=${PORT:-5120}; URL="http://localhost:$PORT/"
if ! curl -s -m 2 "http://127.0.0.1:$PORT/" | grep -q "<title>Hand frame"; then
  node_modules/.bin/vite --host 127.0.0.1 --port $PORT --strictPort --logLevel warn & SERVER=$!
  trap 'kill $SERVER 2>/dev/null' EXIT INT TERM HUP
  for i in {1..60}; do curl -s -m 1 "http://127.0.0.1:$PORT/" | grep -q "<title>Hand frame" && break; kill -0 $SERVER 2>/dev/null || { echo "Port $PORT is taken by another program. Close it and open this again."; read -k1; exit 1; }; sleep 0.2; done
fi
if [ -n "$NO_OPEN" ]; then echo "$URL"; elif [ -d "/Applications/Google Chrome.app" ]; then open -na "Google Chrome" --args --app="$URL" --start-maximized; else open "$URL"; echo "Hand frame works best in Google Chrome."; fi
say_ "Hand frame is open. Close this window to stop it."
[ -n "$SERVER" ] && wait $SERVER
