# Changelog

All notable changes to the MDKJ Gold Invoicing App are logged here.
Entries are in reverse chronological order (newest first).

---

## 2026-04-13

### chore — Migrate from 3-container Docker dev to production-ready serving

**Phase 1: Drop Vite container (Docker, 2 containers)**
- `frontend/src/api/rajsi.js` + `mdkj.js`: API base URL now reads `VITE_API_BASE` env var (fallback: `http://localhost:5003/api/queries`)
- `frontend/.env.production`: sets `VITE_API_BASE=/api/queries` — relative URL baked into production build, no localhost hardcode
- `backend/app/__init__.py`: added SPA static file serving + React Router catch-all (`/<path:path>`); registered after blueprints so `/api/*` routes always win; `FRONTEND_DIR` resolved via `pathlib.Path` from `FRONTEND_DIST` env var
- `backend/requirements.txt`: added `gunicorn` (Linux/Docker) and `waitress` (Windows native)
- `backend/Dockerfile`: CMD changed from `flask run` to `gunicorn wsgi:app -w 2 -b 0.0.0.0:5003 --timeout 60`
- `docker-compose.yml`: removed `frontend:` service; added `./frontend/dist:/app/frontend_dist` volume mount to backend
- `.env`: added `FRONTEND_DIST=/app/frontend_dist`
- `build-and-run.bat` + `build-and-run.sh`: new single-click launchers (npm build → docker compose up → open browser)

**Phase 2: No Docker — native Windows**
- `.env.local`: new env template for native Windows (`@localhost` not `@db`, `FLASK_ENV=production`, `FRONTEND_DIST=../frontend/dist`)
- `setup.bat`: one-time setup — creates Python venv, pip install, initialises both PostgreSQL databases
- `start.bat`: daily launcher — starts PG Windows service if stopped, launches via `waitress-serve`, opens browser
- `backup.bat`: timestamped `pg_dump` of both databases, auto-deletes backups older than 30 days
- `.gitattributes`: forces CRLF line endings for `.bat`/`.ps1` files on Windows checkout (WORA safety)
- `Migration from docker to local.md`: comprehensive reference for both phases including WORA gotchas, verification checklist

**Docs updated:** `INSTALL.md`, `SETUP_NEW_MACHINE.md`, `CODEBASE.md`, `MULTI_COMPANY.md`, `DEPENDENCY_MAP.md`, `backend/README.md`

---

## 2026-04-11

### feat — `payment_type` field on bill (frontend only; backend pending)
- `useBillState.js`: `paymentType` added to `billHeader` (default `''`; restored from `editData.payment_type` on edit)
- `CustomerForm.jsx`: Payment Type `<select>` added (options: Cash, UPI, Credit Card, Debit Card, Bank Transfer, Cheque); hidden from print via `.print-hide` on parent section
- `BillInfo.jsx`: Payment Method line rendered conditionally in `.bill-metadata` — only shows when `paymentType` is set
- `Bill.jsx`: `paymentType` extracted from `first.payment_type` in groupedBills memo; shown in print area metadata and as a pill badge in the Bill History accordion row
- `Bills.css`: `.bills__history-payment` pill style added
- **Backend not yet implemented** — see `PENDING_WORK.md` §1 for DB migration + `insert_full_bill()` changes

### fix — Pagination: LIMIT/OFFSET now actually applied
- `services/queries.py`: `run_paginated_query` and `run_free_query` were computing `offset` but never appending `LIMIT/OFFSET` to the query string — fixed

### fix — `update_record_by_id` simplified
- Removed `_TABLE_PK` map; always uses `WHERE id = :record_id`
- Removed `remark_text` fallback alias
- Removed date parsing on journal update (let DB keep existing `dated`)

---

## 2026-03-16

### feat — Multi-company dual-pool DB routing
- `backend/config.py` rewritten: `DATABASE_URL_RAJSI` + `DATABASE_URL_MDKJ` config keys
- `backend/db.py` rewritten: `COMPANY_ENGINES` dict, `get_db_connection(company)` selects pool by company name
- `backend/__init__.py`: `before_request` middleware reads `X-Company` header → sets `flask.g.company`
- `backend/services/queries.py`: `_get_company()` helper; all 13 `get_db_connection()` calls updated
- `frontend/src/api/rajsi.js` + `mdkj.js`: each sets `X-Company: rajsi/mdkj` default header via `makeApi()`
- Both DBs reset to clean new schema and seeded; `schema_rajsi.sql` + `schema_mdkj.sql` dump files committed

### feat — DB restructure (new schema)
- Dropped: old `bill` (single-row-per-bill), `bill_credit_summary`, `gold`, `journal_entry` tables
- Renamed: `bill_details` → `bill` (one row per line item)
- `stock` gains `rate`, `amount`, `description` columns (absorbs gold use cases)
- `customer_details`: dropped `id SERIAL`, `cust_id VARCHAR(50)` is now sole PK
- `cash`, `remarks`, `journal`: dropped `gstin` column; `remarks` gains `dated`
- New stored procs: `insert_journal()`, `update_journal()`, `delete_journal()` (replaces unified_* family)
- `stock_summary` table + `trg_update_stock_summary` trigger for WAC tracking
- Migration scripts: `migrate_rajsi.sql`, `migrate_mdkj.sql`

### fix — Create Bill dark mode
- `CreateBill.css`: `body.dark-mode` block remaps `--bill-warm-*` CSS vars; `@media screen` wrapper ensures dark styles never bleed into print
- All hardcoded light colors overridden for dark mode (bill preview bg, text, stock deduct panel, draft banner)

### feat — Bill submission confirmation modal (`BillConfirmModal.jsx`)
- New `BillConfirmModal` component shows full bill details (customer, items table, tax breakdown, grand total) before submitting
- `CreateBill.jsx`: `handleRequestSubmit` validates customer then shows modal; actual submit only on confirm

### feat — Custom View overhaul
- Fixed missing `X-Company` header (queries were always hitting rajsi DB regardless of active company)
- Fixed stale table names (`bill_details`, `gold` removed; replaced with correct new schema refs)
- 34 preset queries in 5 tabbed categories: Browse, Bills, Customers, Edit/Fix, Debug
- Subtitle shows active company name

### fix — View Bills print matching Create Bill print
- `Bill.jsx`: `groupedBills` now returns `cgstRate`, `sgstRate`, `igstRate` (derived from first row)
- Totals section uses dynamic rates instead of hardcoded "1.5%"
- "Hallmarking" → "Hallmarking Charges" label; `bold-cell` on Total Taxable value

### fix — ViewTables inline edit (5 bugs)
Five bugs caused "Record updated successfully" when nothing actually changed:

1. **Silent error swallowing** — `updateRecord` never checked response body; backend returning HTTP 200 + `{status:'error'}` always showed success (most visible: bill edits, which the stored proc blocks). Fixed: `_factory.js` now throws if `body.status === 'error'`.
2. **`dated` always nulled** — `update_journal_entry` set `dated = None` for any string value; date field could never be changed. Fixed: parse with `datetime.strptime`.
3. **`remark_text` wrong key** — extracted `d.get('remark_text')` but remarks rows have `remark` column; remark content could never change. Fixed: `d.get('remark_text') or d.get('remark')`.
4. **`remarks` wrong PK** — PK is `remark_id` not `id`; `entry_id: data['id']` was always `undefined`. Fixed: `PK_MAP` in `_factory.js` maps table → correct PK field.
5. **`customer_details` wrong endpoint + wrong PK** — has `cust_id` PK, no `id`, and is not a journal entry. Fixed: routed to `PUT /customer_details/update/<cust_id>`; backend `update_record_by_id` uses `_TABLE_PK` dict and excludes PK from SET clause.

---

## 2026-02-26

### feat — Require customer creation before bill submit (`af3a029`)
- `CreateBill.jsx`: added `handleCreateNewCustomer` — immediately POSTs to `customer_details` via `addRecord()` and stores returned `cust_id` in bill header
- `useBillSubmit.js`: removed all customer-creation logic; now blocks submit with alert if `customerCustId` is empty
- `CustomerForm.jsx`: added creation state badges (Creating…, ✓ Created — ID, ✓ Selected — ID, ✗ No customer linked) and a standalone "+ Create as new customer" button below all form fields

### fix — Save walk-in customer name in bill_details and display on Bills page (`fc30bc0`)
- `backend/services/queries.py`: `insert_full_bill()` now includes `customer_name` in `bill_details` INSERT
- `frontend/pages/Bill.jsx`: customer name fallback order: `cust?.name || first.customer_name || "Walk-in Customer"`

### fix — bill cust_id, Bills page customer lookup, and auto-increment bill number (`9c99be5`)
- Backend `insert_record()`: changed to `INSERT … RETURNING *` and returns `{ status, data: row }` so frontend gets the generated `cust_id`
- Bills page now keyed on `cust_id` (integer) from `bill_details`, not GSTIN
- `useBillState.js`: bill number auto-increment reads `bill_details` newest `bill_no` on mount

### refactor — Complete cust_id migration — drop gstin as FK everywhere (`e0fd179`, `20e6ef4`)
- `customer_details.cust_id` is now the primary key (VARCHAR 50, generated by trigger `generate_cust_id()`):
  - If GSTIN supplied → `cust_id = GSTIN`
  - If no GSTIN → `cust_id = UPPERCASENAME-N` (e.g. `RAM-1`, `RAM-2` for duplicates)
- `customer_details.gstin` made nullable (`ALTER COLUMN gstin DROP NOT NULL`)
- All FK references in `bill_details` now point to `customer_details.cust_id`
- Old `bill` table and journal still carry `gstin` (nullable) for backward compat

### feat — Add Custom View page with SQL query editor (`05e1b17`)
- New page `frontend/src/pages/CustomView.jsx` at route `/custom-view`
- SQL textarea with table chips and preset queries; password-protected via `POST /free` endpoint
- `Ctrl + Enter` to run, Copy CSV button, query timer
- Added "Custom View" link (keyboard shortcut 9) to NavBar

### refactor — Redesign ViewTables with clean filters and modern CSS (`f992557`)
- `ViewTables/` sub-components: FiltersPanel and SmartSearchBar redesigned with cleaner layout

### feat — Rewrite Bills page with bill_details history and per-bill print (`318d530`)
- `Bill.jsx` completely rewritten: fetches from `bill_details` (all line items) instead of the old `bill` table
- Groups rows by `bill_no`, shows expandable accordion with all line items, subtotals, taxes, grand total
- Per-bill Print button — renders full printable bill to browser print dialog
- Metrics: total bills, unique customers (by `cust_id`), total bill value

### feat — Inline customer creation, new bill_details table, full bill submission flow (`97d605b`)
- **DB**: Created `bill_details` table (one row per line item: `bill_no`, `cust_id`, `customer_name`, `description`, `hsn_sac`, `purity`, `weight`, `rate`, `amount`, `cgst/sgst/igst` rates and amounts, `grand_total`, `hallmarking`, `dated`, etc.)
- **Backend**: `insert_full_bill()` in `services/queries.py` — single transaction: inserts N `bill_details` rows + 1 consolidated `bill` row + 1 `journal` row
- **Backend**: New `POST /bill/submit` route in `routes/queries.py`
- **Frontend**: `submitBill()` added to `api/index.jsx` — `POST /bill/submit`
- **Frontend**: `useBillSubmit.js` rewritten to use `submitBill()` and send all items
- **Frontend**: `storeConfig.js`: `getCurrentDate()` changed to return ISO `YYYY-MM-DD` format

---

## 2026-02-18

### Docs — Update all READMEs and dependency map after cleanup
- Rewrote `backend/README.md` to reflect correct startup flow (`wsgi.py → app/__init__.py`)
- Updated `backend/app/README.md` directory tree (removed deleted files from docs)
- Removed docs for deleted frontend components (Sidebar, Header, DataTable, Dashboardx, FinCard, FinMetric, styles.jsx, AddEntry.jsx)
- Updated `DEPENDENCY_MAP.md` layer diagram to show only the 2 active blueprints

### Chore — Remove dead code and unused files (~99 files, ~24,500 lines removed)
**Backend deleted:**
- `backend/app.py` — shadowed by `app/` package, never loaded by wsgi.py
- `backend/app/_routes.py` — old route file, superseded by `routes/queries.py`
- `backend/app/models.py` — ORM models never used (app uses raw SQLAlchemy engine)
- `backend/app/routes/entries.py` — duplicate of journal logic, no frontend calls to `/api/entries/*`
- `backend/app/services/journal.py` — old service file, superseded by `services/queries.py`
- `backend/create.py`, `tester.py`, `create_backend_docs.py` — one-off utility scripts
- `backend/consolebackend.txt`, `backend/lsor`, `backend/app/output.txt` — scratch files
- `backend/docs_backend/` — stale auto-generated docs directory

**Frontend deleted:**
- `frontend copy/` — entire stale backup directory (83 files)
- `src/pages/AddEntry.jsx` — replaced by `EntryDashboard.jsx`
- `src/components/Dashboardx.jsx` — old dashboard prototype
- `src/components/DataTable.jsx` — root-level duplicate, real one lives in `ViewTables/`
- `src/components/Sidebar.jsx` — replaced by `NavBar.jsx`
- `src/components/finance/FinCard.jsx`, `FinMetric.jsx` — unused finance display components
- `src/components/Header.jsx` — replaced by `NavBar.jsx`
- `src/components/styles.jsx` — unused styles component

**Modified:**
- `backend/app/__init__.py` — removed `entries_bp` import and registration
- `backend/app/routes/__init__.py` — removed `entries_bp` reference

### Docs — Add codebase documentation and dependency map
- Created `CODEBASE.md` — top-level architecture overview with data flow and business domain notes
- Created `DEPENDENCY_MAP.md` — cross-layer dependency guide with stored procedure signatures, API shapes, change impact scenarios
- Created `backend/README.md`, `backend/app/README.md`
- Created `frontend/src/README.md`, `frontend/src/pages/README.md`, `frontend/src/components/README.md`

---

## 2026-02-18 — Cursor Fix & Misc Fixes

- `cdd96df` cursor fix 1
- `986307d` few more fixes

---

## 2026-02-16 — Create Bill Refactor

### Refactoring Create Bill (`5f863f9`)
- Split `CreateBill.jsx` into custom hooks: `useCustomers`, `useBillState`, `useBillCalculations`, `useBillSubmit`
- Split bill preview into sub-components: `BillHeader`, `BillInfo`, `ItemsTable`, `ItemRow`, `HallmarkingRow`, `BillTotals`, `BillFooter`, `BillControls`
- Other related commits: `3e62b5d`, `71c3616`

---

## 2026-01-12

- `8ecc493` Backed up old frontend (later deleted in cleanup)

---

## 2026-01-05

- `9b2c282` File cleanup pass
- `f9816ff` Fixes to Bills.jsx and Stock.jsx
- `03713bf` Miscellaneous changes

---

## 2026-01-04

- `af256a8` Range-based query support (`<col>_min` / `<col>_max`); fixed printing mechanism for tables
- `293bcc2` Refactored ViewTables.jsx into sub-components (`DataTable`, `DataRow`, `SmartSearchBar`, `FiltersPanel`)
- `f774455` Fixed table reload issue after edit/delete
- `0149df3` Miscellaneous fixes

---

## 2025-12-15

- `2e01c88` Testing changes
- `9518b31` Tables now show firm name instead of GSTIN

---

## 2025-12-14

- `cc9c5da` Skeuomorphic styling pass complete
- `7b70ba9` Fixed Accounts page styling
- `991e637` Added docs and generation scripts
- `98672bd` Removed unnecessary files

---

## 2025-10-29

- `d3bbe62` Added Summary page support (`bill_credit_summary` view)

---

## 2025-06-25

- `abb8132` Miscellaneous fixes
- `73d7bf2` Fixed CSS of bill
- `6db4ff7` Fixed customer loading issue
- `3cf8ef1` Fixed gold entry issue; added table printing; Accounts page prints correct tables
- `67a6c8a` Bill is fully working

---

## 2025-06-22–23

- `72c31d2` Working on print functionality
- `980cd2d` CSS near complete; Accounts tab + Create Bill remaining

---

## 2025-06-18

- `1b99321` Many bug fixes
- `cbf33ec` Fixed ViewTables
- `e4963b8` Made ViewTable rows inline-editable
- `c309993` Fixed NaN → null conversion from PostgreSQL; created per-table pages; styling

---

## 2025-06-17

- `f7df7e6` Unified entry dashboard working
- `d781716` Basic journal viewing working
- `c51490c` Entry page improvements

---

## 2025-06-16

- `15085ca` Bill creation working end-to-end
- `804da0f` Basic API ↔ frontend connection working
- `5fcd1c2` Frontend scaffolding

---

## 2025-06-15

- `1506f03` Frontend started
- `d36eebe` Backbone functions working through API
- `bac68ca` DB connected to Flask

---

## 2025-06-13

- `d8a236c` **Initial commit**

---

> **Note:** For code-level details of any change, use `git show <hash>` or `git log --stat`.
