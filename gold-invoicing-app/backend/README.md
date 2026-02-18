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
- Enables **Flask-CORS** for all `/api/*` routes (so React on port 5173 can call Flask on 5003)
- Calls `init_db(app)` to set up the database engine
- Registers two active blueprints:
  - `customer_bp` at `/api/customers`
  - `queries_bp` at `/api/queries`
- Defines a home route `/` returning a status message

---

### Configuration

#### `config.py`
Holds the `Config` class. Reads all database credentials from **environment variables**:
- `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`, `DB_NAME`
- Builds `SQLALCHEMY_DATABASE_URI` from them
- `SECRET_KEY` defaults to `"dev"` if not set

Set these in `.env` before running.

---

### Database

#### `db.py`
Sets up the database connection layer. Defines:
- `db` — Flask-SQLAlchemy instance
- `engine` — raw SQLAlchemy engine (used by all active services)
- `Session` — scoped session factory
- `init_db(app)` — initializes engine and session bound to the app
- `get_db_connection()` — returns a raw `engine.connect()` connection

All service functions use `get_db_connection()` (raw engine) for explicit transaction control via `conn.begin()` / `trans.commit()` / `trans.rollback()`.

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
DB_USER=postgres
DB_PASSWORD=mysecret
DB_HOST=db
DB_PORT=5432
DB_NAME=gold_db
SECRET_KEY=your-secret-key
FLASK_APP=wsgi.py
FLASK_ENV=development
```
