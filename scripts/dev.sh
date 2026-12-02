#!/usr/bin/env bash
# Runs all dev watchers at once: server, Vite (client and CSS), and card JSON.
# Ctrl+C stops all of them.
set -euo pipefail

pids=()

cleanup() {
  trap - INT TERM
  echo
  echo "Stopping dev watchers..."
  for pid in "${pids[@]}"; do
    kill "$pid" 2>/dev/null || true
  done
  wait 2>/dev/null || true
}
trap cleanup INT TERM

# Lists the optional extensions present (src/extensions/) before the watchers import them
npm run make:extensions
# Dune: the global stylesheet is its own file (styles.css, see index.html); after Less changes run it again
npm run make:css

npm run dev:server & pids+=($!)
npm run dev:client & pids+=($!)
npm run watch:cards & pids+=($!)

wait
