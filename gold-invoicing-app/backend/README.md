# Backend — Flask API

Python Flask application serving as the API layer between the React frontend and PostgreSQL database.

**Runs on port 5003.**

---

## File Index

### Entry Point

#### `app.py`
Flask **application factory**. Creates the Flask app, loads config from `Config`, initializes SQLAlchemy (`db.init_app`), and registers three blueprints:
- `entries_bp` at `/entries`
- `customer_bp` at `/customer`
- `queries_bp` at root

```python
def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)
    db.init_app(app)
    # register blueprints...
    return app
```

#### `wsgi.py`
Production WSGI entry point. Used by gunicorn in Docker: `gunicorn wsgi:app`.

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
- `db` — Flask-SQLAlchemy instance (used for ORM in old routes)
- `engine` — raw SQLAlchemy engine (used by all active services)
- `Session` — scoped session factory
- `get_db_connection()` — returns a raw `engine.connect()` connection

> **Note:** Most of the app uses `get_db_connection()` (raw engine) rather than `db.session` (ORM). This gives explicit transaction control via `conn.begin()` / `trans.commit()` / `trans.rollback()`.

---

### Application Package (`app/`)

See [app/README.md](app/README.md) for full details.

#### `app/__init__.py`
Package init. Enables **Flask-CORS** for all `/api/*` routes so the React dev server (port 5173) can talk to Flask (port 5003) without cross-origin errors. Also has a home endpoint returning a JSON status message.

#### `app/models.py`
Contains a stub `Invoice` SQLAlchemy model (not actively used). All actual data goes through raw SQL stored procedures. This file is a leftover placeholder.

---

### Dev / Utility Scripts

#### `tester.py`
Ad-hoc testing/debug script. Not part of the production app.

#### `create.py`
Script for one-time DB setup tasks. Not part of the production app.

#### `create_backend_docs.py`
Script that auto-generates backend docs from source. Not part of the production app.

---

## Blueprints Summary

| Blueprint | Prefix | Active? | Purpose |
|-----------|--------|---------|---------|
| `queries_bp` | `/` (no prefix) | Yes — main API | CRUD + journal entry operations |
| `customer_bp` | `/customer` | Minimal — health check only | Was intended for customer ops; actual customer inserts go through `queries_bp` |
| `entries_bp` | `/entries` | **Legacy/deprecated** | Old insert/delete routes; replaced by `queries_bp` journal routes |

---

## Environment Variables Required

```
DB_USER=postgres
DB_PASSWORD=mysecret
DB_HOST=db
DB_PORT=5432
DB_NAME=gold_db
SECRET_KEY=your-secret-key
```
