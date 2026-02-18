# `app/` — Flask Application Package

Contains all routes, services, and utilities for the Flask backend.

---

## Directory Structure

```
app/
├── __init__.py
├── models.py
├── _routes.py          (old/unused)
├── routes/
│   ├── __init__.py
│   ├── queries.py      ← main API routes (active)
│   ├── entries.py      ← legacy routes (deprecated)
│   └── customer.py     ← health check only
├── services/
│   ├── queries.py      ← core service logic (active)
│   └── journal.py      ← old service (used only by deprecated entries_bp)
└── utils/
    └── converters.py   ← export utilities (CSV/Excel)
```

---

## `routes/`

### `routes/queries.py` — Main API (Active)

The primary API blueprint. All frontend traffic goes through here.

**Endpoints:**

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/health` | Health check |
| GET | `/<table>/all` | Fetch all rows from any table, paginated with filters |
| GET | `/<table>/customer/<gstin>` | Fetch rows by GSTIN (legacy route, has bug — calls undefined `get_data_by_gstin`) |
| POST | `/<table>/add` | Direct insert into any table (bypasses journal — use for `customer_details` etc.) |
| PUT | `/<table>/update/<id>` | Direct update by row ID |
| DELETE | `/<table>/delete/<id>` | Direct delete by row ID |
| POST | `/journal/entry` | **Insert a financial entry** (unified — bill/cash/stock/gold/remarks) |
| POST | `/journal/update` | Update an existing entry (requires `entry_id`) |
| POST | `/journal/delete` | Delete an entry (requires `entry_type`, `entry_id`) |
| POST | `/journal/entries` | Batch insert multiple entries atomically |
| GET | `/<table>/schema` | Get column metadata for any table |
| POST | `/free` | Execute raw SQL query (password-protected with `mdkjpass`) |

**Filtering on `/<table>/all`:**
- `page`, `page_size`, `sort_by`, `sort_order` — pagination/sorting
- `start_date`, `end_date` — date range filter on `dated` column
- Any column name as query param → exact match: `?gstin=ABC123`
- `<col>_min` / `<col>_max` → range filter: `?amount_min=1000&amount_max=50000`
- Column names are validated with `is_safe_identifier()` to prevent SQL injection

---

### `routes/entries.py` — Legacy (Deprecated)

Old routes at `/entries/insert` and `/entries/delete`. Uses `db.session` (ORM) and calls `unified_insert_journal_entry` with the old signature that included `making_charge`, `wastage`, `discount`, `gold_weight`. These fields no longer exist in the active DB function.

**Not used by any frontend component.** Kept for reference. Safe to remove eventually.

---

### `routes/customer.py` — Stub

Only has `/customer/health` returning `{"status": "customer OK"}`. Customer CRUD goes through the generic `queries_bp` using the `customer_details` table name.

---

## `services/`

### `services/queries.py` — Core Service Logic (Active)

All active business logic for DB operations.

**Functions:**

#### `get_table_data(table_name, filters, params, page, page_size, sort_by, sort_order, start_date, end_date)`
Fetches rows from any table with pagination, sorting, and dynamic WHERE clause. Uses pandas `read_sql` to convert results to dicts. Validates sort column against actual table columns before applying ORDER BY.

#### `run_paginated_query(query, conn, params, page, page_size, sort_by, sort_order, allowed_sort_cols)`
Generic pagination wrapper — adds `ORDER BY`, `LIMIT`, `OFFSET` to any SQL query and returns list of dicts. Handles NaN → None conversion (PostgreSQL NULL values can come back as NaN via pandas).

#### `insert_record(table_name, data)` / `update_record_by_id` / `delete_record_by_id`
Generic CRUD using parameterized SQL. Used for direct table operations (e.g. inserting into `customer_details`).

#### `unified_insert_journal_entry(entry_type_or_data, ...)`
**The central insert function.** Accepts either a dict or individual named parameters. Calls PostgreSQL stored procedure:
```sql
SELECT * FROM public.unified_insert_journal_entry(
    p_entry_type, p_gstin, p_is_debit, p_dated, p_bank,
    p_remark_text, p_bill_no, p_purity, p_wt, p_rate,
    p_cgst, p_sgst, p_igst, p_weight, p_cash_amount
)
```
Manages explicit `BEGIN` / `COMMIT` / `ROLLBACK`. Returns dict with `journal_ts`, `entry_type`, `entry_id`, `amount`, `remark_id`, `is_debit`.

#### `unified_update_journal_entry(entry_type_or_data, ...)`
Same pattern as insert but calls `public.unified_update_journal_entry(...)`. Requires `entry_id`. Date passed as string is coerced to `None` (update doesn't change date).

#### `unified_delete_journal_entry(entry_type_or_data, ...)`
Calls `public.unified_delete_journal_entry(p_entry_type, p_entry_id, p_remark_text)`. Optional `remark_text` for audit trail.

#### `batch_insert_journal_entries(entry_list)`
Loops through a list of entries. All share **one transaction** — if any entry fails, all roll back. Returns list of results or `failed_index` + error.

#### `get_table_schema(table_name)`
Queries `information_schema.columns` to return column names, types, nullable, max length.

#### `run_free_query(raw_query, page, page_size, sort_by, sort_order)`
Executes any raw SQL (SELECT). Used by the password-protected `/free` endpoint. No write protection — depends on password gate in the route.

> **Note:** This file contains many hundreds of lines of commented-out old implementations of `unified_insert_journal_entry`. These show the evolution from doing inserts directly in Python → to delegating to a PostgreSQL stored procedure. They are safe to ignore.

---

### `services/journal.py` — Old Service (Deprecated)

Used only by the deprecated `entries_bp`. Has `insert_entry()` and `delete_entry()` which call old DB functions with a different signature. Not relevant to current app flow.

---

## `utils/`

### `utils/converters.py`
Utility functions for exporting DataFrames:
- `df_to_csv(df)` → CSV string
- `df_to_excel(df)` → Excel bytes

Not connected to any route currently. Available for future export feature.
