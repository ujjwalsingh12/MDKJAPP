#!/bin/bash
# ══════════════════════════════════════════════════════════════
#  switch.sh — switch the active company
#  Usage:  ./switch.sh rajsi
#          ./switch.sh mdkj
# ══════════════════════════════════════════════════════════════

COMPANY=${1}

if [ -z "$COMPANY" ]; then
    echo "Usage: ./switch.sh <company>"
    echo "Available: rajsi, mdkj"
    exit 1
fi

ENV_FILE=".env.$COMPANY"

if [ ! -f "$ENV_FILE" ]; then
    echo "Error: $ENV_FILE not found"
    exit 1
fi

# Copy to .env (used by backend + docker-compose)
cp "$ENV_FILE" .env

# Copy to frontend/.env (used by Vite dev server)
cp "$ENV_FILE" frontend/.env

DB=$(grep '^DB_NAME=' .env | cut -d= -f2)
STORE=$(grep '^VITE_STORE_NAME=' .env | cut -d= -f2)

echo ""
echo "✓ Switched to: $COMPANY"
echo "  Store : $STORE"
echo "  DB    : $DB"
echo ""
echo "Next steps:"
echo "  • Restart backend:   docker-compose restart backend"
echo "  • First time setup:  docker-compose exec db createdb -U postgres $DB"
echo "  • Frontend hot-reloads automatically (Vite picks up new frontend/.env)"
echo ""
