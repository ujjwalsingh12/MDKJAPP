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

# ── Git: checkout company branch ──────────────────────────────
echo "Switching git branch to $COMPANY..."
git -C "$(dirname "$0")" checkout "$COMPANY"

if [ $? -ne 0 ]; then
    echo ""
    echo "Error: git checkout $COMPANY failed."
    echo "Commit or stash your changes first, then re-run this script."
    exit 1
fi

# ── Env files ─────────────────────────────────────────────────
# Copy to .env (used by backend + docker-compose)
cp "$ENV_FILE" .env

# Copy to frontend/.env (used by Vite dev server)
cp "$ENV_FILE" frontend/.env

DB=$(grep '^DB_NAME=' .env | cut -d= -f2)
STORE=$(grep '^VITE_STORE_NAME=' .env | cut -d= -f2)

# ── Backend ───────────────────────────────────────────────────
# --force-recreate is required so Docker re-reads env_file; plain restart does not
docker-compose up -d --force-recreate backend

echo ""
echo "✓ Switched to: $COMPANY"
echo "  Branch: $COMPANY"
echo "  Store : $STORE"
echo "  DB    : $DB"
echo ""
echo "  Frontend hot-reloads automatically (Vite picks up new frontend/.env)"
echo ""
