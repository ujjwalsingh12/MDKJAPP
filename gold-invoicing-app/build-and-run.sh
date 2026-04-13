#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

echo "========================================="
echo " Gold Invoicing App - Build and Start"
echo "========================================="
echo

# Check Docker is running
if ! docker info >/dev/null 2>&1; then
    echo "ERROR: Docker is not running. Start Docker Desktop first."
    exit 1
fi

echo "[1/3] Building React frontend..."
cd "$SCRIPT_DIR/frontend"
npm install
npm run build
cd "$SCRIPT_DIR"

echo "[2/3] Starting Docker services (db + backend)..."
docker compose up -d --build

echo "[3/3] Waiting for app to be ready..."
sleep 5
open "http://localhost:5003" 2>/dev/null || xdg-open "http://localhost:5003" 2>/dev/null || true

echo
echo "App is running at http://localhost:5003"
echo "To stop: docker compose down"
