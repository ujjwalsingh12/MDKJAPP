# How the Gold Invoicing App Works

A plain-English technical guide. Covers every layer of the system — what each part does, how they talk to each other, and where to look when something breaks.

---

## The Big Picture

```
Browser (http://localhost:5003)
    │
    │  opens the page (HTML/CSS/JS files)
    ▼
Flask (port 5003)
    │   ├── serves React app (static files from frontend/dist/)
    │   └── handles all API calls (/api/queries/*)
    │
    │  SQL queries via SQLAlchemy
    ▼
PostgreSQL (port 5432)
    ├── gold_db_rajsi   ← Rajsi Art Jewels data
    └── gold_db_mdkj    ← MDKJ Jewellers data
```

**One port. One process.** Flask does two jobs:
1. Serves the React app (the visual interface)
2. Handles all API calls (data in and out of the database)

There is no separate frontend server. Everything goes through port 5003.

---

## Layer 1 — The Database (PostgreSQL)

### What it stores

| Table | What's in it |
|-------|-------------|
| `bill` | One consolidated row per bill (bill_no, totals, tax amounts) |
| `bill_details` | One row per line item inside a bill (weight, purity, amount, etc.) |
| `cash` | Cash and bank transactions |
| `stock` | Jewelry stock entries |
| `gold` | Raw gold / bullion entries |
| `remarks` | Notes and annotations |
| `journal` | Every financial event, one row per event — the central ledger |
| `customer_details` | Customer registry (name, phone, address, GSTIN) |
| `stock_summary` | Cached WAC (Weighted Average Cost) per purity |

### The golden rule: everything goes through stored procedures

You cannot insert directly into `bill`, `cash`, `stock`, `gold`, or `remarks`. Every write goes through a PostgreSQL stored procedure which atomically:
1. Inserts into the type-specific table (`bill`, `cash`, etc.)
2. Inserts a row into `journal` (the audit trail)

Key stored procedures:
- `insert_journal(...)` — single insert
- `update_journal(...)` — update an existing entry
- `delete_journal(...)` — soft-delete with audit note

### Two separate databases, same PostgreSQL server

Both companies share one PostgreSQL instance but have completely separate databases. There is zero data sharing between them.

```
PostgreSQL server (localhost:5432)
├── gold_db_rajsi   ← all Rajsi data (tables, procedures, triggers)
└── gold_db_mdkj    ← all MDKJ data (identical schema, separate data)
```

---

## Layer 2 — The Backend (Flask)

### File structure

```
backend/
├── wsgi.py                  ← entry point: app = create_app()
├── config.py                ← reads DATABASE_URL_RAJSI / _MDKJ from env
├── db.py                    ← creates SQLAlchemy engines for both companies
└── app/
    ├── __init__.py          ← app factory: blueprints + static serving
    ├── routes/
    │   ├── queries.py       ← all API routes (/api/queries/*)
    │   └── customer.py      ← health check only
    └── services/
        └── queries.py       ← all database logic (699 lines)
```

### How a request travels through Flask

```
1. Browser sends: GET /view/bill
   → catch-all route in __init__.py
   → Flask serves frontend/dist/index.html
   → React boots, renders the Bill page in the browser

2. Bill page JS sends: GET /api/queries/bill_details/all
   → queries_bp route: get_table_data('bill_details', ...)
   → services/queries.py: run_paginated_query(...)
   → SQLAlchemy: SELECT * FROM bill_details LIMIT 20 OFFSET 0
   → Returns JSON array to the browser
```

### Company routing (multi-tenancy)

Every API request from the browser includes a header:
```
X-Company: rajsi   (or mdkj)
```

Flask reads this in `before_request` and stores it in `flask.g.company`. Every database query then calls `get_db_connection(g.company)` to get the right database engine.

```
Request with X-Company: rajsi  →  connects to gold_db_rajsi
Request with X-Company: mdkj   →  connects to gold_db_mdkj
```

This happens on every single request. Both companies always work simultaneously — it's not a server switch, it's a per-request routing decision.

### How Flask serves the React app

`backend/app/__init__.py` registers a catch-all route **after** all API blueprints:

```python
@app.route('/', defaults={'path': ''})
@app.route('/<path:path>')
def serve_frontend(path):
    if path and (FRONTEND_DIR / path).exists():
        return send_from_directory(FRONTEND_DIR, path)   # JS/CSS/images
    return send_from_directory(FRONTEND_DIR, 'index.html')  # everything else
```

Route priority:
- `/api/queries/*` → handled by blueprint (never reaches catch-all)
- `/assets/index-abc123.js` → real file exists in dist/ → served directly
- `/view/bill` → not a real file → returns `index.html` → React Router takes over
- `/` → returns `index.html`

This is why pressing F5 on `/view/bill` works correctly.

### WSGI server (how Flask actually runs)

| Context | Server | How |
|---------|--------|-----|
| Docker (production) | Gunicorn | `gunicorn wsgi:app -w 2 -b 0.0.0.0:5003` |
| Native Windows | Waitress | `waitress-serve --port=5003 --call wsgi:create_app` |
| Dev (local, no Docker) | Flask dev server | `flask run --port=5003` |

Gunicorn is Unix-only. Waitress runs on Windows. Flask dev server is single-threaded and not suitable for real use. Both Gunicorn and Waitress are in `requirements.txt`.

---

## Layer 3 — The Frontend (React)

### How the React app is built and served

**Development** (you, on your Mac):
```
npm run dev   →  Vite dev server on port 5173
                 Hot reload works
                 API calls go to http://localhost:5003
```

**Production** (what the client runs):
```
npm run build  →  Vite compiles everything to frontend/dist/
                  dist/ contains: index.html + assets/ (JS, CSS, images)
                  Flask serves this on port 5003
                  No Node.js needed on client machine
```

The key difference: in production, `VITE_API_BASE=/api/queries` (from `frontend/.env.production`). In dev, it falls back to `http://localhost:5003/api/queries`. Same code path, different URL.

### How the frontend picks the active company

The company is stored in `localStorage` under the key `activeCompany`. When the user switches companies in the UI, the page reloads and `api/index.jsx` reads the new value:

```js
const _active = localStorage.getItem('activeCompany') || 'rajsi';
const _api    = _active === 'mdkj' ? mdkjApi : rajsiApi;
```

Each company API module (`rajsi.js`, `mdkj.js`) sends a different `X-Company` header with every Axios request, routing it to the right database on the Flask side.

### API factory pattern

`frontend/src/api/_factory.js` creates an Axios instance with a base URL and default headers. `rajsi.js` and `mdkj.js` each call `makeApi(API_BASE, { 'X-Company': 'rajsi' })` — the result is an object of ready-to-call functions (`fetchAll`, `submitBill`, etc.). `api/index.jsx` picks the right one based on `activeCompany`.

### React Router

The app uses React Router with HTML5 history (`BrowserRouter`). Routes:
- `/` → Entry Dashboard
- `/create-bill` → Create Bill
- `/view/bill` → Bill history
- `/view/stock` → Stock view
- `/view/journal` → Journal view
- `/accounts` → Customer accounts
- `/custom-view` → Raw SQL query tool

Because Flask serves `index.html` for any unrecognised path, all these routes work on direct load and F5 refresh.

---

## Data Flow: Creating a Bill

This is the most complex operation — tracing it end to end:

```
1. User fills CustomerForm in CreateBill
   → "+ Create as new customer" clicked
   → POST /api/queries/customer_details/add
   → PostgreSQL trigger generate_cust_id() runs
   → Returns { data: { cust_id: "RAMESH-1" } }
   → cust_id stored in React state

2. User adds items to bill

3. User clicks Submit
   → useBillSubmit.js builds payload:
      { bill_header: {..., customerCustId: "RAMESH-1"},
        items: [{description, weight, rate, amount, ...}],
        totals: {cgstAmount, sgstAmount, grandTotal, ...} }
   → POST /api/queries/bill/submit
   → Flask: insert_full_bill(bill_header, items, totals)
   → BEGIN transaction
      → INSERT INTO bill_details (one row per item)
      → INSERT INTO bill (one consolidated row)
      → INSERT INTO journal (one row, amount = grand_total)
   → COMMIT
   → { status: "success", bill_id: 42 }

4. React shows success toast, clears form
```

---

## Environment Variables: What Goes Where

| Variable | Used by | Purpose |
|----------|---------|---------|
| `DATABASE_URL_RAJSI` | Flask | SQLAlchemy connection string for Rajsi DB |
| `DATABASE_URL_MDKJ` | Flask | SQLAlchemy connection string for MDKJ DB |
| `SECRET_KEY` | Flask | Session signing key |
| `FLASK_APP` | Flask CLI | Entry point file |
| `FLASK_ENV` | Flask | `development` or `production` |
| `FRONTEND_DIST` | Flask | Path to built React `dist/` folder |
| `VITE_API_BASE` | Vite (build) | API base URL baked into JS bundle |
| `POSTGRES_USER/PASSWORD/DB` | Docker only | PostgreSQL container init |

**Two .env files:**
- `.env` — used by Docker (`@db:5432` hostname, `FRONTEND_DIST=/app/frontend_dist`)
- `.env.local` — used for native Windows (`@localhost:5432`, `FRONTEND_DIST=../frontend/dist`)

`frontend/.env.production` — used only during `npm run build`, sets `VITE_API_BASE=/api/queries`.

---

## How Startup Works

### Docker startup sequence

```
docker compose up
  │
  ├── Postgres container starts, runs gold_db_dump.sql (first time only)
  ├── Postgres healthcheck passes
  │
  └── Flask container starts (depends_on: db healthy)
        │
        ├── pip install (already cached in image layer)
        ├── wsgi.py: create_app()
        │     ├── Config loads DATABASE_URL_RAJSI + _MDKJ from .env
        │     ├── init_db(): creates two SQLAlchemy engines
        │     ├── Registers blueprints (/api/customers, /api/queries)
        │     └── Registers catch-all static serving route
        └── Gunicorn starts listening on 0.0.0.0:5003
```

### Native Windows startup sequence (start.bat)

```
start.bat runs
  │
  ├── Checks if postgresql-x64-15 service is running
  │     └── If not: net start postgresql-x64-15
  │
  └── cd backend/ && venv\Scripts\activate
        └── waitress-serve --port=5003 --call wsgi:create_app
              ├── create_app() runs (same as above)
              └── Waitress starts listening on 0.0.0.0:5003
```

---

## Where to Look When Something Breaks

| Symptom | Check |
|---------|-------|
| Blank page at localhost:5003 | `frontend/dist/` exists? Run `npm run build` first |
| 404 on all API calls | Flask container running? `docker compose ps` |
| F5 on `/view/bill` gives 404 | catch-all route missing or registered before blueprints |
| "Cannot connect to DB" | DB host in `.env`: `@db:` for Docker, `@localhost:` for native |
| Company data crossed | `X-Company` header missing or wrong in browser dev tools |
| Changes to backend not reflected | Container not restarted: `docker compose restart backend` |
| Changes to frontend not reflected | Rebuild: `npm run build` then restart containers |
| Windows: `waitress-serve` not found | venv not activated, or `pip install waitress` not run |
| Windows: DB connection refused | PostgreSQL service not running: `net start postgresql-x64-15` |

---

## Key Files Quick Reference

| What you want to change | File |
|------------------------|------|
| API routes | `backend/app/routes/queries.py` |
| Database queries | `backend/app/services/queries.py` |
| Flask app setup | `backend/app/__init__.py` |
| Frontend API calls | `frontend/src/api/_factory.js` |
| Company-specific API config | `frontend/src/api/rajsi.js`, `mdkj.js` |
| React routes | `frontend/src/routes.jsx` |
| Bill creation logic | `frontend/src/hooks/useBillSubmit.js`, `useBillState.js` |
| Bill UI | `frontend/src/components/bill/` |
| ViewTables | `frontend/src/components/ViewTables/` |
| Store config (name, address, GSTIN) | `.env.rajsi` / `.env.mdkj` → `VITE_STORE_*` |
| Docker config | `gold-invoicing-app/docker-compose.yml` |
| Windows launcher | `start.bat`, `setup.bat` |
| Database schema | `schema_rajsi.sql`, `schema_mdkj.sql` |
