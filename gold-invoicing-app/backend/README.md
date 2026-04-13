# Backend — Flask API

Python Flask application serving as the API layer between the React frontend and PostgreSQL database.

**Runs on port 5003.**

---

## How It Starts

`FLASK_APP=wsgi.py` in `.env`. Flask runs `wsgi.py` → which calls `from app import create_app` → which executes `app/__init__.py`.

```
wsgi.py → app/__init__.py → registers blueprints → Flask starts
```

---

## File Index

### Entry Points

#### `wsgi.py`
The only entry point. Imports `create_app` from the `app/` package and calls it.
```python
from app import create_app
app = create_app()
```

#### `app/__init__.py`
The actual application factory. Does everything:
- Creates Flask app, loads `Config`
- Enables **Flask-CORS** for all `/api/*` routes
- Calls `init_db(app)` to set up the dual database engines
- Registers two active blueprints:
  - `customer_bp` at `/api/customers`
  - `queries_bp` at `/api/queries`
- Registers a catch-all route that serves the React production build from `FRONTEND_DIST`
  (SPA fallback to `index.html` so React Router works on page refresh)

---

### Configuration

#### `config.py`
Holds the `Config` class. Reads from **environment variables**:
- `DATABASE_URL_RAJSI` — full connection string for Rajsi Art Jewels DB
- `DATABASE_URL_MDKJ` — full connection string for MDKJ Jewellers DB
- `SECRET_KEY` defaults to `"dev"` if not set

Set these in `.env` (Docker) or `.env.local` (native Windows) before running.

---

### Database

#### `db.py`
Sets up the **dual-engine** database connection layer. Defines:
- `COMPANY_ENGINES` — dict mapping `'rajsi'` and `'mdkj'` to their SQLAlchemy engines
- `init_db(app)` — creates both engines from `DATABASE_URL_RAJSI` / `DATABASE_URL_MDKJ`
- `get_db_connection(company)` — returns a raw `engine.connect()` for the given company

The active company per request is set by `before_request` middleware reading the `X-Company` HTTP header, stored in `flask.g.company`.

All service functions use `get_db_connection()` for explicit transaction control via `conn.begin()` / `trans.commit()` / `trans.rollback()`.

---

### Application Package (`app/`)

See [app/README.md](app/README.md) for full details.

---

## Blueprints Summary

| Blueprint | Prefix | Purpose |
|-----------|--------|---------|
| `queries_bp` | `/api/queries` | Main API — all CRUD + journal entry operations |
| `customer_bp` | `/api/customers` | Health check only (`/api/customers/health`) |

Customer inserts/reads go through `queries_bp` using the `customer_details` table name dynamically.

---

## Environment Variables Required

```
# Dual DB connection strings
DATABASE_URL_RAJSI=postgresql://postgres:mysecret@db:5432/gold_db_rajsi
DATABASE_URL_MDKJ=postgresql://postgres:mysecret@db:5432/gold_db_mdkj

# Flask
SECRET_KEY=your-secret-key
FLASK_APP=wsgi.py
FLASK_ENV=development       # use 'production' for native Windows installs

# Frontend dist path (where Flask looks for built React files)
FRONTEND_DIST=/app/frontend_dist   # Docker default
# FRONTEND_DIST=../frontend/dist   # native Windows alternative
```

> **Docker vs native Windows:** Docker uses `@db:5432` as the DB hostname (Docker internal DNS).
> Native Windows installs use `@localhost:5432`. See `.env.local` for the Windows template.
