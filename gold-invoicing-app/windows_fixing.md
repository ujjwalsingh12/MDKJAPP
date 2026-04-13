# Windows Deployment Fix Plan

**Date:** 2026-04-13  
**Bugs addressed:** BUG-3 (`.env` not loaded) and BUG-4 (`!PG_SERVICE!` broken)  
**Status:** Plan only — not yet executed

---

## Overview

Two bugs block the Windows native deployment path (`start.bat` + Waitress). Neither touches business logic. Both are small, isolated changes. They must be fixed together before handing the app to the Windows x64 client.

---

## BUG-3 — `.env` Not Loaded by Waitress

### Root cause (detailed)

Flask's auto-loading of `.env` via `python-dotenv` only activates when you run `flask run`. It does **not** activate when any other process launches the app — including `waitress-serve`, `gunicorn`, or direct `python wsgi.py`.

`start.bat` runs:
```bat
waitress-serve --port=5003 --call wsgi:create_app
```

Waitress imports `wsgi.py`, which calls `create_app()`, which calls `Config`, which calls `os.getenv('DATABASE_URL_RAJSI')`. At this point the env var has never been set — it returns `None` — and `db.py` raises:

```
RuntimeError: Missing config key: DATABASE_URL_RAJSI
```

The app crashes before accepting a single request.

`python-dotenv` is already in `requirements.txt` but `load_dotenv()` is never called anywhere in the codebase. It was installed but never wired up.

### Why fix it in `wsgi.py` (not `start.bat`)

Three options were considered:

| Option | Verdict |
|---|---|
| A. Add `load_dotenv()` to `wsgi.py` | ✅ Chosen |
| B. Parse `.env` in `start.bat` with a `for /f` loop and `set` each variable | ❌ Fragile — breaks on `=` in values, comments, blank lines, quotes |
| C. Use `setx` in `setup.bat` to write vars to Windows system environment permanently | ❌ Risky — persists secrets to the system registry; leaks DB password to other users on the machine |

Option A is the right call because:
- `python-dotenv` is already a declared dependency
- It handles comments, blank lines, quoted values, and special characters correctly
- It's the intended use of the library
- The fix is one function call in one file
- It works identically on all platforms (Docker, Mac dev, Windows native)

### The `.env` file path

`wsgi.py` lives at `backend/wsgi.py`.  
The `.env` file lives at `gold-invoicing-app/.env` (one level up from `backend/`).

When `start.bat` runs `waitress-serve`, the working directory is `backend/`. If `load_dotenv()` is called with no arguments, it searches the current directory then walks up — it will find `gold-invoicing-app/.env`. However, relying on directory walk-up is implicit and could silently pick up the wrong file if the directory structure changes.

**The explicit approach is safer:** use `Path(__file__).parent.parent / '.env'` inside `wsgi.py`. `__file__` is always the absolute path of `wsgi.py` regardless of the working directory, so this resolves correctly in every context.

```
Path(__file__)                          → /path/to/backend/wsgi.py
Path(__file__).parent                   → /path/to/backend/
Path(__file__).parent.parent            → /path/to/gold-invoicing-app/
Path(__file__).parent.parent / '.env'  → /path/to/gold-invoicing-app/.env  ✅
```

### Critical: `override=False`

`load_dotenv(dotenv_path, override=False)` means: "load values from the file, but only for variables that are NOT already set in the environment."

This is mandatory. Docker injects its env vars directly into the container's environment (from `docker-compose.yml`). Those vars use `@db:5432` as the database host (Docker internal DNS). If `override=True`, then `.env` values (which have `@localhost:5432`) would silently overwrite Docker's correct vars, breaking the Docker deployment.

`override=False` ensures:
- Docker environment → Docker vars win → `@db:5432` used ✅
- Windows native → no pre-set vars → `.env` file loaded → `@localhost:5432` used ✅

### Exact change — `backend/wsgi.py`

**File:** `gold-invoicing-app/backend/wsgi.py`

Current state (3 lines):
```python
from app import create_app

app = create_app()
```

After fix (7 lines):
```python
from pathlib import Path
from dotenv import load_dotenv

# Load .env before create_app() reads os.getenv().
# override=False means real environment variables (set by Docker) always win.
load_dotenv(Path(__file__).parent.parent / '.env', override=False)

from app import create_app

app = create_app()
```

That is the entire change to fix BUG-3.

---

## BUG-4 — `!PG_SERVICE!` Without `EnableDelayedExpansion`

### Root cause (detailed)

Windows `cmd.exe` has two variable expansion modes:

- **Normal expansion** (`%VAR%`): evaluated when the line is parsed — works with plain `setlocal`
- **Delayed expansion** (`!VAR!`): evaluated when the line is executed — requires `setlocal EnableDelayedExpansion`

Inside an `if` block or after a `&&` chain, normal `%VAR%` expansion is evaluated at parse time (before the block runs), so changes made inside the block are invisible to subsequent lines in the same block. Delayed expansion `!VAR!` fixes this — it re-evaluates at execution time.

`start.bat` uses `!PG_SERVICE!` throughout the PostgreSQL detection block, but the script opens with:
```bat
setlocal
```
not:
```bat
setlocal EnableDelayedExpansion
```

Without `EnableDelayedExpansion`, the `!` characters are treated as literal text. So `!PG_SERVICE!` never resolves to the variable — it literally evaluates as the string `!PG_SERVICE!`. Every comparison (`if "!PG_SERVICE!"==""`) compares the literal text `!PG_SERVICE!` against `""`, which is always false. PostgreSQL is never detected, never started.

### Exact change — `start.bat`

**File:** `gold-invoicing-app/start.bat`

**Change line 2 only:**

```bat
REM Before:
setlocal

REM After:
setlocal EnableDelayedExpansion
```

That is the entire change to fix BUG-4.

### While we're in `start.bat` — dead code cleanup (same edit)

Lines 44–52 of `start.bat` contain dead code that was clearly intended to load the `.env` but never actually does anything:

```bat
if not exist .env (
    if exist "%APP_DIR%.env" (
        REM Load from parent directory
        set DOTENV_PATH=%APP_DIR%.env    ← sets a variable nobody reads
    ) else (
        echo ERROR: .env not found. Run setup.bat first.
        pause & exit /b 1
    )
)
```

`DOTENV_PATH` is set but never used. This was likely an unfinished attempt to solve BUG-3 from the bat-script side. Now that BUG-3 is fixed in Python, this block should be replaced with a simple existence check that gives a clear error if `.env` is missing:

```bat
if not exist "%APP_DIR%.env" (
    echo ERROR: .env not found. Run setup.bat first.
    pause & exit /b 1
)
```

This is a cleanup, not a functional change, but it removes misleading dead code.

---

## Files Changed — Summary

| File | Change | Lines affected |
|---|---|---|
| `backend/wsgi.py` | Add `load_dotenv()` call before `create_app()` | +5 lines |
| `start.bat` | `setlocal` → `setlocal EnableDelayedExpansion` | Line 2, 1 word change |
| `start.bat` | Replace dead `DOTENV_PATH` block with clean `.env` check | Lines 44–52, minor rewrite |

No database changes. No schema changes. No frontend changes.

---

## Order of Execution

1. Fix `wsgi.py` first — it is the load-bearing fix for BUG-3.
2. Fix `start.bat` — both changes (line 2 and dead code cleanup) in one edit.
3. Do not rebuild the Docker image for this — BUG-3 and BUG-4 only affect the Windows native path. Docker deployment is unaffected (Docker sets its own env vars; `override=False` protects it).

---

## How to Verify After Fixing

### Verify BUG-3 is fixed (on Windows)
1. Double-click `start.bat`
2. The console window must NOT immediately crash — it should print `App starting at http://localhost:5003 ...`
3. Open `http://localhost:5003` in browser — the app must load
4. Open browser dev tools → Network tab — make an API call → it must return data, not a DB connection error

### Verify BUG-4 is fixed (on Windows)
1. Stop the PostgreSQL service manually: `net stop postgresql-x64-15`
2. Double-click `start.bat`
3. Console must print `Starting PostgreSQL service (postgresql-x64-15)...` followed by `PostgreSQL started.`
4. App must load normally

### Verify Docker is unaffected (on Mac/dev)
1. `docker compose up -d`
2. `curl http://localhost:5003/api/queries/health` → must return `{"status":"ok"}`
3. The Docker `.env` uses `@db:5432` — confirm by checking a DB fetch returns real data (not a localhost connection error)

---

## Risks and Edge Cases

| Risk | Assessment |
|---|---|
| `override=False` breaks Docker if `.env` is somehow present inside the container | No risk — Docker builds don't copy `.env` (it's in `.gitignore` / not in Dockerfile COPY). Container has no `.env` file, so `load_dotenv` call is a no-op inside Docker. |
| `start.bat` with `EnableDelayedExpansion` breaks `!` characters in echo strings | The existing echo strings in the file contain no `!` characters, so no impact. |
| `.env` file is missing on client machine | The `start.bat` check (after cleanup) will print a clear error and pause — better than the current silent crash. |
| Client has PostgreSQL 16+ installed (service name `postgresql-x64-16`) | BUG-4 fix enables the detection logic but only checks v14/v15. If client installs v16, detection still misses it. This is a pre-existing gap, not introduced by this fix. Worth noting but out of scope here. |
