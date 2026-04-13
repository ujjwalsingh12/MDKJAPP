# Migration from Docker to Local

Tracks the two-phase migration of the Gold Invoicing App from a 3-container Docker dev
setup to a lightweight production deployment.

---

## Background

**Original setup (3 containers, ~700MB RAM):**
- `gold_react` — Vite dev server (heavy, dev-only)
- `gold_flask` — Flask dev server
- `gold_pg` — PostgreSQL

**Problem:** Required Docker Desktop, multiple manual steps, and was too RAM-heavy for the
client's machine.

**Goal:** Single double-click to launch.

---

## Phase 1 — Drop Vite Container (Done)

React is built to static files and served directly by Flask.
Only 2 containers run: `gold_pg` + `gold_flask`.

### What changed

| File | Change |
|------|--------|
| `frontend/src/api/rajsi.js` | API base URL now reads `VITE_API_BASE` env var (falls back to localhost:5003) |
| `frontend/src/api/mdkj.js` | Same |
| `frontend/.env.production` | Sets `VITE_API_BASE=/api/queries` — relative URL, no localhost hardcode |
| `backend/app/__init__.py` | Added SPA static file serving + React Router catch-all |
| `backend/requirements.txt` | Added `gunicorn` and `waitress` |
| `backend/Dockerfile` | CMD changed from `flask run` to `gunicorn wsgi:app` |
| `docker-compose.yml` | Removed `frontend:` service; added `frontend/dist` volume mount to backend |
| `.env` | Added `FRONTEND_DIST=/app/frontend_dist` |
| `build-and-run.bat` | **New** — Windows launcher (npm build → docker compose up → open browser) |
| `build-and-run.sh` | **New** — Mac/Linux launcher (same flow) |

### How to run (Phase 1)

**First time or after frontend code changes:**
```
Windows:  double-click build-and-run.bat
Mac/Linux: ./build-and-run.sh
```

**Daily start (no frontend changes):**
```
docker compose up -d
```
Then open http://localhost:5003

**Stop:**
```
docker compose down
```

### How the static serving works

`backend/app/__init__.py` registers a catch-all route **after** the API blueprints:

```python
@app.route('/', defaults={'path': ''})
@app.route('/<path:path>')
def serve_frontend(path):
    if path and (FRONTEND_DIR / path).exists():
        return send_from_directory(str(FRONTEND_DIR), path)
    return send_from_directory(str(FRONTEND_DIR), 'index.html')
```

- `/api/*` routes are matched by blueprints first — catch-all never fires for API calls
- Any real file in `dist/` (JS, CSS, images) is served directly
- Everything else returns `index.html` — React Router handles the rest
- Pressing F5 on `/view/bill` works correctly (no 404)

The `FRONTEND_DIST` env var controls the path:
- Docker: `/app/frontend_dist` (volume mounted from `frontend/dist/`)
- Native Windows: `../frontend/dist` (relative to `backend/` working dir)

---

## Phase 2 — No Docker, Native Windows (Done)

PostgreSQL runs as a Windows service (auto-starts on boot).
Flask runs via Waitress WSGI server from a Python venv.
No Docker, no Node.js, no dev tools needed on client machine.

**Estimated RAM: ~150MB total** (vs ~700MB with Docker dev stack).

### Prerequisites (one-time installs)

The client installs these manually once:

1. **PostgreSQL 15 for Windows**
   - Download from: https://www.postgresql.org/download/windows/
   - Default port: 5432, default user: postgres
   - Set password to: `mysecret` (or update `.env` accordingly)
   - Installer registers it as a Windows service automatically

2. **Python 3.11 or 3.12 for Windows**
   - Download from: https://python.org
   - Check "Add Python to PATH" during install
   - Check "Add psql to PATH" or add `C:\Program Files\PostgreSQL\15\bin` to PATH manually

### What changed

| File | Change |
|------|--------|
| `.env.local` | **New** — Windows env template (`@localhost` not `@db`, `FLASK_ENV=production`) |
| `setup.bat` | **New** — one-time setup: creates venv, pip install, initialises DBs |
| `start.bat` | **New** — daily launcher: starts PG service if stopped, launches Waitress |
| `backup.bat` | **New** — timestamped pg_dump of both databases, auto-deletes after 30 days |
| `.gitattributes` | **New** — forces CRLF for `.bat`/`.ps1` files on Windows checkout |

### How to run (Phase 2 — Native Windows)

**First time only:**
1. Install PostgreSQL 15 for Windows
2. Install Python 3.11+ for Windows
3. Add `C:\Program Files\PostgreSQL\15\bin` to PATH
4. Copy the app folder to `C:\GoldApp\` (keep the path short)
5. Double-click `setup.bat` — follow the prompts

**Every day:**
- Double-click `start.bat`
- Browser opens to http://localhost:5003

**Back up data:**
- Double-click `backup.bat`
- Backups saved in `backups/` folder, older than 30 days auto-deleted

### Key differences between Docker .env and .env.local

| Setting | Docker (`.env`) | Native Windows (`.env.local`) |
|---------|-----------------|-------------------------------|
| DB host | `@db:5432` | `@localhost:5432` |
| FLASK_ENV | `development` | `production` |
| FRONTEND_DIST | `/app/frontend_dist` | `../frontend/dist` |

> **The `@db` vs `@localhost` difference is the #1 cause of connection errors.**
> Docker uses the service name `db` as a hostname (Docker internal DNS).
> Native installs use `localhost`. Never mix them up.

### WSGI: Gunicorn vs Waitress

| Server | Platform | Used in |
|--------|----------|---------|
| Gunicorn | Linux only (Docker container) | Phase 1 Dockerfile |
| Waitress | Windows (and Linux/Mac) | Phase 2 `start.bat` |

Both are in `requirements.txt`. Gunicorn fails silently on Windows import — it's unused
on Windows so this doesn't matter.

---

## WORA: ARM Mac M1 (dev) → Windows x86 (client)

**The app code is fully portable.** Platform differences are isolated.

- Python/Flask: pure Python, runs everywhere
- React `dist/`: compiled JS/CSS/HTML, platform-agnostic
- `requirements.txt`: pip resolves the correct binary wheel per platform automatically
- Docker (Phase 1): multi-arch images; each machine builds locally so no cross-arch issue

### Rules to not break WORA

1. **Never ship the Mac venv to the client.** It contains ARM64 binaries. `setup.bat`
   runs `pip install` fresh on Windows — mandatory.

2. **`.bat` files must have CRLF line endings.** `.gitattributes` handles this automatically
   on Windows `git checkout`. Do not manually edit line endings.

3. **File paths in Python must use `pathlib` or `os.path`**, not hardcoded `/` separators.
   `backend/app/__init__.py` uses `pathlib.Path` for `FRONTEND_DIR`.

4. **Do not push ARM64 Docker images** to a registry for client use. Either build on
   client's machine or use `docker buildx build --platform linux/amd64`.

5. **Python version must match** (major.minor). Develop on 3.11 or 3.12.
   `psycopg2-binary` supports 3.8–3.12 on `win_amd64`. Avoid 3.13 for now.

---

## Verification Checklist

### Phase 1
- [ ] `cd frontend && npm run build` — `dist/` folder created
- [ ] `docker compose up -d --build` — only 2 containers start (db + backend)
- [ ] `http://localhost:5003` — app loads, no blank page
- [ ] Navigate to `/view/bill`, press F5 — page reloads correctly (SPA catch-all works)
- [ ] Submit a bill — data saves to DB
- [ ] `docker stats` — no `gold_react` container running

### Phase 2
- [ ] `setup.bat` runs without errors, both databases created
- [ ] `start.bat` opens browser, app loads at http://localhost:5003
- [ ] Create a bill and submit it
- [ ] Kill `start.bat` window, run it again — bill still there (data persisted)
- [ ] Restart Windows, double-click `start.bat` — works with no manual steps
- [ ] `backup.bat` creates files in `backups/` folder
- [ ] Task Manager shows ~150MB RAM usage total
