# Backend & Database Audit Report
**Date:** 2026-03-14
**Branch:** rajsi
**Scope:** Full static analysis of backend Python + DB layer. Live API tests pending (Docker was offline).

---

## Summary

| Severity | Count |
|---|---|
| 🔴 Critical (broken/data-corrupting) | 5 |
| 🟠 Security | 4 |
| 🟡 Code Quality / Reliability | 6 |

---

## 🔴 Critical Issues

---

### C1 — `GET /<table>/customer/<gstin>` always crashes (NameError)

**File:** `backend/app/routes/queries.py:80`
**File:** `backend/app/services/queries.py:1559`

```python
# routes/queries.py — calls this:
result = get_data_by_gstin(table, gstin)

# services/queries.py — function is COMMENTED OUT at line 1559:
# def get_data_by_gstin(table_name, gstin):
```

`get_data_by_gstin` is not imported and not defined anywhere in active code. Every call to this route raises `NameError: name 'get_data_by_gstin' is not defined`. The route is dead. Not currently called by the frontend, so no user-visible breakage — but it will crash if hit.

**Fix:** Either implement or remove the route.

---

### C2 — Mutable default argument causes cross-request filter pollution

**File:** `backend/app/services/queries.py:38`

```python
# WRONG — the SAME list object is reused across all calls
def get_table_data(table_name, filters=[], params={}, ...):
    if start_date and end_date:
        filters.append("dated BETWEEN :start_date AND :end_date")  # mutates shared list!
        params["start_date"] = start_date
        params["end_date"] = end_date
```

This is a classic Python bug. The `filters=[]` and `params={}` default arguments are created **once** at function definition time, not on each call. If any request passes `start_date`/`end_date`, that filter gets permanently appended to the shared list. All subsequent requests — even ones with no date filter — will carry that filter. This can make data appear to "disappear" after a date-filtered query, until the server restarts.

Same bug exists in `run_paginated_query(params={})`.

**Fix:**
```python
def get_table_data(table_name, filters=None, params=None, ...):
    if filters is None: filters = []
    if params is None: params = {}
```

---

### C3 — bill_details stores wrong tax amounts (all items get full bill tax, not per-item)

**File:** `backend/app/services/queries.py:1667–1673`

```python
# In the per-item loop:
"cgst_amount": cgst_amount,   # ← this is the TOTAL bill CGST e.g. ₹300
"sgst_amount": sgst_amount,   # ← same for every item
"igst_amount": igst_amount,
```

For a 3-item bill with CGST total ₹300, every row in `bill_details` stores `cgst_amount = 300`. If you sum `cgst_amount` across a bill's rows, you get 3× the real tax. The Bills page reads `first.cgst_amount` (only the first row), so display is correct — but any aggregate query on `bill_details` for tax amounts will be wrong.

Additionally, `cgst_rate`, `sgst_rate`, `igst_rate` are always 0 because the frontend (useBillSubmit.js) never sends per-item tax rates — only bill-level totals.

**Fix:** Divide tax amounts proportionally per item weight/amount, or store 0 and keep totals only at bill level. The rate columns should be derived from `taxRates` and sent per item from the frontend.

---

### C4 — `insert_full_bill` returns journal row ID as `journal_ts` (not a timestamp)

**File:** `backend/app/services/queries.py:1720–1733`

```python
journal_row = conn.execute(
    text("INSERT INTO journal ... RETURNING id"),  # ← RETURNING id (integer)
    ...
)
journal_ts = journal_row.fetchone()[0]   # ← this is the row id, e.g. 42
return { "journal_ts": str(journal_ts) }  # ← frontend gets "42", not a timestamp
```

The variable is misnamed. It stores the integer row `id`, not a timestamp. The frontend doesn't use this value currently so no visible breakage, but it will matter if any code ever uses `journal_ts` from the bill submit response.

---

### C5 — `batch_insert_journal_entries` crashes with UnboundLocalError on empty list

**File:** `backend/app/services/queries.py:568`

```python
for i, entry in enumerate(entry_list):
    ...

except Exception as e:
    ...
    logging.error(f"Batch insert failed at entry index {i}: ...")  # ← i undefined if list was empty
    return { ..., "failed_index": i }   # ← UnboundLocalError
```

If `entry_list` is empty or the exception fires before the loop runs, `i` is undefined, and the except block raises `UnboundLocalError`, masking the real error.

---

## 🟠 Security Issues

---

### S1 — SQL injection via table name (no allowlist)

**File:** `backend/app/services/queries.py:40`

```python
query = f"SELECT * FROM {table_name}"
```

`table_name` comes directly from the URL `/<table>/all`. Flask captures it as a string but does zero validation. A crafted request like `GET /bill; DROP TABLE bill;--/all` could be dangerous depending on the DB driver's handling. The column name filter (`is_safe_identifier`) in the route layer guards columns but not the table name.

**Fix:** Add an allowlist of valid table names:
```python
ALLOWED_TABLES = {'bill', 'bill_details', 'cash', 'stock', 'gold', 'remarks', 'journal', 'customer_details', 'bill_credit_summary'}
if table_name not in ALLOWED_TABLES:
    return {"error": "Invalid table"}, 400
```

---

### S2 — SQL injection via column names in insert/update

**File:** `backend/app/services/queries.py:63–65`, `82–84`

```python
cols = ', '.join(data.keys())          # column names from user input, directly in SQL
placeholders = ', '.join([f":{k}" for k in data.keys()])
query = text(f"INSERT INTO {table_name} ({cols}) VALUES ({placeholders}) RETURNING *")
```

Values are parameterized (safe), but column names are interpolated directly. A request with key `"id; DROP TABLE customer_details; --"` would be inserted into the query string.

---

### S3 — Hardcoded password in source code

**File:** `backend/app/routes/queries.py:213`

```python
REQUIRED_PASSWORD = "mdkjpass"
```

The `/free` SQL editor password is hardcoded. It's committed to git and visible to anyone with repo access. Should be an environment variable.

---

### S4 — CORS wildcard accepts all origins

**File:** `backend/app/__init__.py:10`

```python
CORS(app, resources={r"/api/*": {"origins": "*"}})
```

Any website can make API calls to this backend. Since this runs locally with no auth, this is low risk in practice — but worth tightening to `localhost` origins only.

---

## 🟡 Code Quality / Reliability

---

### Q1 — Debug `print("hah", ...)` left in production code

**File:** `backend/app/services/queries.py:136`

```python
print("hah", entry_type_or_data, cust_id, is_debit, dated, bank, ...)
```

Fires on every single journal entry insert. Dumps all input parameters (including customer IDs) to stdout. Should be removed or replaced with `logging.debug`.

---

### Q2 — `run_free_query` leaks DB connection on error

**File:** `backend/app/services/queries.py:267–287`

```python
def run_free_query(raw_query, ...):
    conn = get_db_connection()
    ...
    df = pd.read_sql(text(base_query), conn)
    return df.to_dict(orient="records")
    # ← no finally block, conn never closed on exception
```

If the query raises an exception, `conn` is never closed. Under load, this exhausts the connection pool.

---

### Q3 — `customer_bp` has double URL prefix (broken health route)

**File:** `backend/app/routes/customer.py:3`, `backend/app/__init__.py:17`

```python
# customer.py
customer_bp = Blueprint("customer", __name__, url_prefix="/customer")

# __init__.py
app.register_blueprint(customer_bp, url_prefix="/api/customers")
```

The blueprint's own prefix `/customer` stacks on top of the registration prefix `/api/customers`, making the actual route `/api/customers/customer/health` instead of `/api/customers/health`.

---

### Q4 — Silent import suppression makes debugging hard

**File:** `backend/app/services/queries.py:1–4`

```python
try:
    from db import get_db_connection
except:
    pass
```

Bare `except: pass` hides all import errors. If `db.py` has a bug, this silently swallows it and the service fails later with a confusing `NameError: get_db_connection` instead of showing the real error.

---

### Q5 — Duplicate logging setup scattered across file

`import logging` appears at lines 189, 193, 289, 480. `logging.basicConfig(level=logging.INFO)` is called inside `unified_insert_journal_entry`, `unified_update_journal_entry`, `batch_insert_journal_entries`, `insert_full_bill` — every function call re-configures logging. Should be set once at module level.

---

### Q6 — ~800 lines of commented-out dead code

**File:** `backend/app/services/queries.py:786–1570`

Old alternative implementations, test functions, and legacy code. Makes the file 1757 lines when active code is ~300 lines. Creates confusion about which implementation is actually running.

---

## Database Schema Notes

These are based on code analysis (Docker offline, live schema not queryable):

| Table | Potential issue |
|---|---|
| `bill_details` | `cgst_rate`, `sgst_rate`, `igst_rate` always stored as 0; `cgst_amount/sgst_amount/igst_amount` are bill totals repeated on every row |
| `journal` | `journal_ts` column name implies timestamp but `insert_full_bill` treats it as integer ID |
| `bill` | `cust_id` FK is nullable (good) but old entries may have NULL cust_id |

---

## Recommended Fix Priority

| # | Issue | Effort | Impact |
|---|---|---|---|
| 1 | C2 — Mutable default args | 5 min | High — causes silent wrong data |
| 2 | Q1 — Remove debug print | 1 min | Medium — logs sensitive data |
| 3 | Q2 — Fix connection leak in run_free_query | 5 min | Medium |
| 4 | S1 — Table name allowlist | 15 min | Medium |
| 5 | S3 — Move password to env var | 10 min | Low (internal app) |
| 6 | C3 — Fix tax amounts per item in bill_details | 30 min | Low (display not affected) |
| 7 | C1 — Remove/fix dead GSTIN route | 5 min | Low (not called) |
| 8 | Q6 — Delete 800 lines of dead code | 10 min | Low |
| 9 | C5 — Fix batch insert UnboundLocalError | 5 min | Low (feature not used) |

---

## Live Tests — To Run When Docker is Up

```bash
# Start containers first
docker-compose up -d

# 1. Health
curl http://localhost:5003/api/queries/health

# 2. Fetch tables
curl "http://localhost:5003/api/queries/customer_details/all?page=1&page_size=5"
curl "http://localhost:5003/api/queries/bill_details/all?page=1&page_size=5"
curl "http://localhost:5003/api/queries/journal/all?page=1&page_size=5"

# 3. Schema checks
curl "http://localhost:5003/api/queries/bill_details/schema"
curl "http://localhost:5003/api/queries/journal/schema"

# 4. Test the broken GSTIN route (should crash)
curl "http://localhost:5003/api/queries/bill/customer/TESTGSTIN"

# 5. Verify mutable default bug (run twice, second should NOT have date filter from first)
curl "http://localhost:5003/api/queries/journal/all?start_date=2026-01-01&end_date=2026-01-31"
curl "http://localhost:5003/api/queries/journal/all"  # should return all rows

# 6. DB: verify bill_details tax columns
docker exec -it gold_pg psql -U postgres -d gold_db_rajsi -c \
  "SELECT bill_no, cgst_rate, sgst_rate, cgst_amount, sgst_amount FROM bill_details LIMIT 5;"

# 7. DB: check stored procedures exist
docker exec -it gold_pg psql -U postgres -d gold_db_rajsi -c \
  "SELECT routine_name FROM information_schema.routines WHERE routine_type='FUNCTION' AND routine_schema='public';"
```
