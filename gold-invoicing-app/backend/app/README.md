# `app/` — Flask Application Package

Contains all routes, services, and utilities for the Flask backend.

---

## Directory Structure

```
app/
├── __init__.py             ← app factory + blueprint registration
├── routes/
│   ├── __init__.py
│   ├── queries.py          ← main API routes (all active traffic)
│   └── customer.py         ← health check only
├── services/
│   ├── __init__.py
│   └── queries.py          ← core service + DB logic
└── utils/
    ├── __init__.py
    └── converters.py       ← CSV/Excel export helpers
```

---

## `routes/`

### `routes/queries.py` — Main API

The only active blueprint. All frontend traffic goes through here under the `/api/queries` prefix.

**Endpoints:**

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/health` | Health check |
| GET | `/<table>/all` | Fetch all rows from any table, paginated with filters |
| GET | `/<table>/customer/<gstin>` | Fetch rows by GSTIN |
| POST | `/<table>/add` | Direct insert into any table (used for `customer_details`) |
| PUT | `/<table>/update/<id>` | Direct update by row ID |
| DELETE | `/<table>/delete/<id>` | Direct delete by row ID |
| POST | `/journal/entry` | **Insert a financial entry** (unified — bill/cash/stock/gold/remarks) |
| POST | `/journal/update` | Update an existing entry (requires `entry_id`) |
| POST | `/journal/delete` | Delete an entry (requires `entry_type`, `entry_id`) |
| POST | `/journal/entries` | Batch insert multiple entries atomically |
| POST | `/bill/submit` | **Submit a full multi-item bill** (bill_details rows + consolidated bill + journal entry) |
| GET | `/<table>/schema` | Get column metadata for any table |
| POST | `/free` | Execute raw SQL query (password-protected with `mdkjpass`) |

**Filtering on `/<table>/all`:**
- `page`, `page_size`, `sort_by`, `sort_order` — pagination/sorting
- `start_date`, `end_date` — date range filter on `dated` column
- Any column name as query param → exact match: `?gstin=ABC123`
- `<col>_min` / `<col>_max` → range filter: `?amount_min=1000&amount_max=50000`
- Column names are validated with `is_safe_identifier()` to prevent SQL injection

---

### `routes/customer.py` — Stub

Only has `/customer/health` returning `{"status": "customer OK"}`. Customer CRUD goes through `queries_bp` using the `customer_details` table name.

---

## `services/`

### `services/queries.py` — Core Service Logic

All active business logic for DB operations.

**Functions:**

#### `get_table_data(table_name, filters, params, page, page_size, sort_by, sort_order, start_date, end_date)`
Fetches rows from any table with pagination, sorting, and dynamic WHERE clause. Uses pandas `read_sql` to convert results to dicts. Validates sort column against actual table columns before applying ORDER BY.

#### `run_paginated_query(query, conn, params, page, page_size, sort_by, sort_order, allowed_sort_cols)`
Generic pagination wrapper — adds `ORDER BY`, `LIMIT`, `OFFSET` to any SQL query and returns list of dicts. Handles NaN → None conversion (PostgreSQL NULLs can come back as NaN via pandas).

#### `insert_record(table_name, data)` / `update_record_by_id` / `delete_record_by_id`
Generic CRUD using parameterized SQL. Used for direct table operations (e.g. inserting into `customer_details`).
`insert_record` uses `INSERT … RETURNING *` and returns `{ "status": "success", "data": dict(row) }` — the full inserted row including any trigger-generated values (e.g. `cust_id`).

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
Same pattern as insert but calls `public.unified_update_journal_entry(...)`. Requires `entry_id`. Date passed as string is coerced to `None` (updates don't change the date).

#### `unified_delete_journal_entry(entry_type_or_data, ...)`
Calls `public.unified_delete_journal_entry(p_entry_type, p_entry_id, p_remark_text)`. Optional `remark_text` for audit trail.

#### `batch_insert_journal_entries(entry_list)`
Loops through a list of entries within **one shared transaction** — if any entry fails, all roll back. Returns list of results or `failed_index` + error.

#### `insert_full_bill(bill_header, items, totals)`
**Inserts a complete multi-item bill in one transaction:**
1. Resolves customer `cust_id` from `bill_header.customerCustId`
2. Inserts one row per item into `bill_details` (including `customer_name` for walk-in fallback)
3. Inserts one consolidated row into `bill` (wt = sum of weights, rate = grand_total/wt for backward compat)
4. Inserts one `journal` row with `amount = grand_total`, `entry_type = 'bill'`

Returns `{ status, bill_id, journal_ts, entry_id }`. Called by `POST /bill/submit`.

#### `get_table_schema(table_name)`
Queries `information_schema.columns` to return column names, types, nullable, max length.

#### `run_free_query(raw_query, page, page_size, sort_by, sort_order)`
Executes any raw SQL (SELECT only in practice). Used by the password-protected `/free` endpoint.

> **Note:** This file has many hundreds of lines of commented-out old implementations of `unified_insert_journal_entry`, showing the evolution from Python-level inserts to calling a PostgreSQL stored procedure. They can be safely ignored.

---

## `utils/`

### `utils/converters.py`
Utility functions for exporting DataFrames:
- `df_to_csv(df)` → CSV string
- `df_to_excel(df)` → Excel bytes

Not connected to any route currently. Available for a future export feature.
