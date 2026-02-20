#!/usr/bin/env bash
set -euo pipefail

# ─── Colors ───────────────────────────────────────────────────────────────────
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

ok()   { echo -e "${GREEN}✔${NC} $1"; }
warn() { echo -e "${YELLOW}⚠${NC} $1"; }
err()  { echo -e "${RED}✖${NC} $1"; }
info() { echo -e "${BLUE}ℹ${NC} $1"; }

# ─── Move to script directory ─────────────────────────────────────────────────
cd "$(dirname "$0")"

echo ""
echo -e "${BLUE}╔══════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║   CodeVision — AI Code Review Assistant      ║${NC}"
echo -e "${BLUE}║   MCP Server + OpenAI + Open WebUI           ║${NC}"
echo -e "${BLUE}╚══════════════════════════════════════════════╝${NC}"
echo ""

# ─── Check .env file ─────────────────────────────────────────────────────────
if [ ! -f .env ]; then
  if [ -f .env.example ]; then
    warn ".env file not found. Copying from .env.example..."
    cp .env.example .env
    err "Please edit .env and set your OPENAI_API_KEY, then run this script again."
    exit 1
  else
    err ".env file not found and no .env.example available."
    exit 1
  fi
fi

# ─── Validate OpenAI API key ─────────────────────────────────────────────────
OPENAI_API_KEY=$(grep -E '^OPENAI_API_KEY=' .env | cut -d= -f2)

if [ -z "$OPENAI_API_KEY" ] || [ "$OPENAI_API_KEY" = "sk-your-key-here" ]; then
  err "OPENAI_API_KEY is not set or still has the placeholder value."
  err "Edit .env and set a valid OpenAI API key."
  exit 1
fi

ok "OpenAI API key found"

# ─── Detect container runtime ─────────────────────────────────────────────────
if command -v docker &>/dev/null; then
  COMPOSE="docker compose"
  ok "Using Docker"
elif command -v podman &>/dev/null; then
  COMPOSE="podman-compose"
  ok "Using Podman"
else
  err "Neither Docker nor Podman found. Please install one of them."
  exit 1
fi

# ─── Build and start ──────────────────────────────────────────────────────────
info "Building and starting services..."
$COMPOSE up --build -d

# ─── Wait for services ────────────────────────────────────────────────────────
info "Waiting for services to be healthy..."

TIMEOUT=120
ELAPSED=0
INTERVAL=5

while [ $ELAPSED -lt $TIMEOUT ]; do
  MCP_HEALTHY=$($COMPOSE ps --format json mcp-server 2>/dev/null | python3 -c "
import sys, json
data = json.loads(sys.stdin.read())
if isinstance(data, list): data = data[0] if data else {}
print(data.get('Health', data.get('health', '')))" 2>/dev/null || echo "")

  if [ "$MCP_HEALTHY" = "healthy" ]; then
    break
  fi

  sleep $INTERVAL
  ELAPSED=$((ELAPSED + INTERVAL))
  echo -n "."
done

echo ""

if [ $ELAPSED -ge $TIMEOUT ]; then
  warn "Timed out waiting for services. Check logs with: docker compose logs"
else
  ok "All services are running!"
fi

# ─── Print access info ────────────────────────────────────────────────────────
WEBUI_PORT=$(grep -E '^WEBUI_PORT=' .env | cut -d= -f2)
WEBUI_PORT=${WEBUI_PORT:-3000}

echo ""
echo -e "${GREEN}╔══════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║   CodeVision is ready!                       ║${NC}"
echo -e "${GREEN}╠══════════════════════════════════════════════╣${NC}"
echo -e "${GREEN}║                                              ║${NC}"
echo -e "${GREEN}║   Open WebUI:  http://localhost:${WEBUI_PORT}          ║${NC}"
echo -e "${GREEN}║   MCP Server:  http://localhost:8080/health  ║${NC}"
echo -e "${GREEN}║   MCPO Proxy:  http://localhost:8000/docs    ║${NC}"
echo -e "${GREEN}║                                              ║${NC}"
echo -e "${GREEN}║   Stop with:   ./stop.sh                     ║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════════╝${NC}"
echo ""
