#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

echo "Stopping CodeVision services..."

if command -v docker &>/dev/null; then
  docker compose down
elif command -v podman &>/dev/null; then
  podman-compose down
else
  echo "Neither Docker nor Podman found."
  exit 1
fi

echo "All services stopped."
