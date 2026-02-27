#!/bin/bash
# ══════════════════════════════════════════════════════════════
#  setup.sh — one-command setup for a new machine
#  Usage:  ./setup.sh
#          ./setup.sh rajsi        (skip the prompt)
# ══════════════════════════════════════════════════════════════

set -e

echo ""
echo "╔══════════════════════════════════════╗"
echo "║   Gold Invoicing App — First Setup   ║"
echo "╚══════════════════════════════════════╝"
echo ""

# ── Check Docker is running ───────────────────────────────────
if ! docker info > /dev/null 2>&1; then
    echo "Error: Docker is not running."
    echo "Start Docker Desktop and try again."
    exit 1
fi

# ── Pick a company ────────────────────────────────────────────
COMPANY=${1}

if [ -z "$COMPANY" ]; then
    echo "Which company do you want to activate?"
    echo "  rajsi  →  Rajsi Art Jewels"
    echo "  mdkj   →  MDKJ Jewellers"
    echo ""
    read -p "Enter company name: " COMPANY
fi

ENV_FILE=".env.$COMPANY"

if [ ! -f "$ENV_FILE" ]; then
    echo ""
    echo "Error: '$ENV_FILE' not found."
    echo "Available: rajsi, mdkj"
    exit 1
fi

# ── Copy env files ────────────────────────────────────────────
cp "$ENV_FILE" .env
cp "$ENV_FILE" frontend/.env

STORE=$(grep '^VITE_STORE_NAME=' .env | cut -d= -f2)
DB=$(grep '^DB_NAME=' .env | cut -d= -f2)

echo ""
echo "✓ Company    : $STORE"
echo "✓ Database   : $DB"
echo ""

# ── Build and start ───────────────────────────────────────────
echo "Building and starting containers..."
echo "(This takes a few minutes on the first run — coffee time ☕)"
echo ""

docker-compose up --build -d

echo ""
echo "Waiting for database to be ready and schema to load..."

# Poll until Postgres is accepting connections
MAX=30
COUNT=0
until docker exec gold_pg pg_isready -U postgres -q 2>/dev/null; do
    COUNT=$((COUNT + 1))
    if [ $COUNT -ge $MAX ]; then
        echo ""
        echo "Warning: Postgres didn't become ready in time."
        echo "Try: docker-compose logs db"
        break
    fi
    printf "."
    sleep 2
done

echo ""
echo ""
echo "╔══════════════════════════════════════╗"
echo "║         Setup complete!              ║"
echo "╚══════════════════════════════════════╝"
echo ""
echo "  Store    : $STORE"
echo "  Database : $DB"
echo ""
echo "  Open in browser:"
echo "  → Frontend  :  http://localhost:5173"
echo "  → API health:  http://localhost:5003/api/queries/health"
echo ""
echo "  Day-to-day commands:"
echo "  → Start   :  docker-compose up -d"
echo "  → Stop    :  docker-compose down"
echo "  → Switch  :  ./switch.sh rajsi  (or mdkj)"
echo ""
