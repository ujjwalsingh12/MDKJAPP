# Dependency Map & Change Impact Guide

This document maps every cross-layer dependency in the codebase. Use this before making any change to understand what else must be updated in sync.

---

## Layer Overview

```
┌─────────────────────────────────────────────────────────┐
│                    FRONTEND (React)                      │
│   pages/  components/  api/index.jsx  utils/            │
└───────────────────────┬─────────────────────────────────┘
                        │ HTTP (Axios) — port 5003
                        │ /api/queries/* endpoints only
┌───────────────────────▼─────────────────────────────────┐
│                    BACKEND (Flask)                       │
│   wsgi.py → app/__init__.py                             │
│   routes/queries.py → services/queries.py               │
└───────────────────────┬─────────────────────────────────┘
                        │ SQLAlchemy — named params
                        │ Stored procedure calls
┌───────────────────────▼─────────────────────────────────┐
│                  DATABASE (PostgreSQL)                   │
│   Stored procs + Tables + Views                         │
└─────────────────────────────────────────────────────────┘
```

---

## 1. Database → Backend Dependencies

### Stored Procedures Called by Python

These are the most critical dependencies. If you change the PostgreSQL function signature, you MUST update the Python callers.

#### `public.unified_insert_journal_entry`

Called by Python in 2 places:
- `services/queries.py:unified_insert_journal_entry()` (single insert)
- `services/queries.py:batch_insert_journal_entries()` (batch insert)

**Parameter contract (Python → DB, named params):**
```
p_entry_type    → entry_type (str)       'bill'|'cash'|'stock'|'gold'|'remarks'
p_gstin         → gstin (str)            customer GSTIN
p_is_debit      → is_debit (bool)        True=debit, False=credit
p_dated         → dated (date)           defaults to today
p_bank          → bank (bool)            True=bank txn, False=cash txn
p_remark_text   → remark_text (str|None)
p_bill_no       → bill_no (str|None)     required for 'bill' type
p_purity        → purity (str|None)      e.g. '22CT'
p_wt            → wt (float|None)        weight for bills
p_rate          → rate (float|None)      rate per gram for bills
p_cgst          → cgst (float|None)      tax amount (not %)
p_sgst          → sgst (float|None)
p_igst          → igst (float|None)
p_weight        → weight (float|None)    weight for stock/gold entries
p_cash_amount   → cash_amount (float|None) required for 'cash' type
```

**Return contract (DB → Python, by row index):**
```
row[0] → journal_ts      (timestamp)
row[1] → entry_type      (str)
row[2] → entry_id        (int)     ID of the inserted row in bill/cash/stock/gold table
row[3] → amount          (decimal)
row[4] → remark_id       (int|None)
row[5] → is_debit        (bool)
```

---

#### `public.unified_update_journal_entry`

Called by Python in 1 place:
- `services/queries.py:unified_update_journal_entry()`

**Parameters:** Same as insert, PLUS:
```
p_entry_id      → entry_id (int)         ID of the entry to update (REQUIRED)
```
Note: `p_dated` is passed as `None` during updates (date changes are not supported).

**Return contract:** Same row[0]–row[5] structure as insert.

---

#### `public.unified_delete_journal_entry`

Called by Python in 1 place:
- `services/queries.py:unified_delete_journal_entry()`

**Parameters (much simpler):**
```
p_entry_type    → entry_type (str)
p_entry_id      → entry_id (int)
p_remark_text   → remark_text (str|None)   audit reason for deletion
```

**Return contract:** Same row[0]–row[5] structure.

---

### Tables Accessed via Generic SQL (in `services/queries.py`)

These tables are accessed by name dynamically. The table name is passed as a string from the frontend URL.

| Table / View | Read | Write | Notes |
|---|---|---|---|
| `bill` | `get_table_data()` | Via stored proc only | Columns: bill_no, gstin, purity, wt, rate, cgst, sgst, igst, dated, bank |
| `cash` | `get_table_data()` | Via stored proc only | Columns: gstin, amount, dated, bank |
| `stock` | `get_table_data()` | Via stored proc only | Columns: gstin, purity, weight, dated |
| `gold` | `get_table_data()` | Via stored proc only | Columns: gstin, purity, weight, dated |
| `remarks` | `get_table_data()` | Via stored proc only | Columns: gstin, remark, remark_id |
| `journal` | `get_table_data()` | Via stored proc only | Columns: gstin, entry_type, entry_id, amount, dated, bank, is_debit, remark_id |
| `customer_details` | `get_table_data()` | `insert_record()` | Columns: gstin, name, address, phone, email |
| `bill_credit_summary` | `get_table_data()` | Read-only view | Columns: purity, bank, total_weight, average_rate, last_updated |
| `information_schema.columns` | `get_table_schema()` | Never | Used only for schema introspection |

---

## 2. Backend → Frontend Contract (API Shapes)

### `POST /journal/entry` (Insert any entry)

**Request (what frontend must send):**
```json
{
  "entry_type": "bill|cash|stock|gold|remarks",
  "gstin": "27ABCDE1234F1Z5",
  "is_debit": false,
  "dated": "2024-01-15",
  "bank": true,
  "remark_text": "optional note",

  // bill-specific:
  "bill_no": "INV-001",
  "purity": "22CT",
  "wt": 10.5,
  "rate": 6000,
  "cgst": 94.5,
  "sgst": 94.5,
  "igst": 0,

  // cash-specific:
  "cash_amount": 50000,

  // stock/gold-specific:
  "weight": 15.0
}
```

**Response (what frontend gets back):**
```json
{
  "status": "success",
  "journal_ts": "2024-01-15T10:30:00",
  "entry_type": "bill",
  "entry_id": 42,
  "amount": 126000.0,
  "remark_id": null,
  "is_debit": false
}
```

---

### `POST /journal/update` (Update an entry)

**Request:** Same as insert, but `entry_id` is REQUIRED. `dated` is ignored (passed as null).

```json
{
  "entry_id": 42,
  "entry_type": "bill",
  "gstin": "...",
  ... (same fields as insert)
}
```

---

### `POST /journal/delete` (Delete an entry)

**Request:**
```json
{
  "entry_type": "bill",
  "entry_id": 42,
  "remark_text": "reason for deletion (optional)"
}
```

---

### `POST /journal/entries` (Batch insert)

**Request:** Array of entry objects (same shape as single insert):
```json
[
  { "entry_type": "bill", ... },
  { "entry_type": "cash", ... }
]
```

**Response:**
```json
{
  "status": "success",
  "results": [
    { "journal_ts": "...", "entry_type": "bill", "entry_id": 1, "amount": 63000, "remark_id": null, "is_debit": true },
    ...
  ]
}
```

---

### `GET /<table>/all` (Fetch any table)

**Request query params:**
```
page=1
page_size=20
sort_by=id
sort_order=desc
start_date=2024-01-01   ← filters by 'dated' column
end_date=2024-12-31
gstin=27ABCDE1234F1Z5   ← exact column match
amount_min=1000          ← range: amount >= 1000
amount_max=50000         ← range: amount <= 50000
```

**Response:** Raw array of table rows — all columns returned as-is.

---

### `POST /<table>/add` (Direct insert, used for customer_details)

**Request:**
```json
{
  "gstin": "27ABCDE1234F1Z5",
  "name": "Rajsi Jewels",
  "address": "Varanasi, UP",
  "phone": "9415000000",
  "email": "rajsi@example.com"
}
```

---

## 3. Frontend → API Mapping (What Each Component Calls)

| Component / Hook | Endpoint Called | Fields Sent | Fields Read from Response |
|---|---|---|---|
| `EntryDashboard.jsx` | `POST /journal/entry` | entry_type, gstin, is_debit, dated, bank, remark_text, bill_no, purity, wt, rate, cgst, sgst, igst, cash_amount, weight | status (success/fail only) |
| `useBillSubmit.jsx` | `POST /customer_details/add` | gstin, name, phone, address, email | success/fail |
| `useBillSubmit.jsx` | `POST /journal/entry` | entry_type="bill", gstin, dated, bank=false, bill_no, wt, rate, cgst, sgst, igst, weight, cash_amount, is_debit=true | status, entry_id |
| `useRowEditing.jsx` (ViewTables2) | `POST /journal/update` | all row fields + entry_type (=table name) + entry_id (=row.id) | success/fail |
| `ViewTables2` delete | `POST /journal/delete` | entry_type, entry_id, remark_text | success/fail |
| `useTableData.jsx` | `GET /<tableName>/all` | page, page_size, sort_by, sort_order, + filter params | data[] |
| `useCustomers.jsx` | `GET /customer_details/all` | page=1, page_size=2000 | gstin, name, phone, address |
| `Accounts.jsx` | `GET /customer_details/all` | page=1, page_size=2000 | gstin, name, phone, address |
| `Accounts.jsx` | `GET /journal/all` | page=1, page_size=5000 | gstin, entry_type, is_debit, bank, dated, amount |
| `Bill.jsx` | `GET /bill/all` | page=1, page_size=5000 | wt, rate, gstin |
| `Stock.jsx` | `GET /bill_credit_summary/all` | page=1, page_size=1000 | purity, bank, total_weight, average_rate |
| `Stock.jsx` | `GET /stock/all` | page=1, page_size=1000 | all stock columns |
| `Summary.jsx` | `GET /bill_credit_summary/all` | sort_order="asc" | all columns |
| `CreateCustomer.jsx` | `POST /customer_details/add` | gstin, name, address, phone, email | success/fail |

---

## 4. Hardcoded Values That Must Stay in Sync

### Entry Type Strings
The string values `'bill'`, `'cash'`, `'stock'`, `'gold'`, `'remarks'` are hardcoded in multiple layers. If you add/rename an entry type, update all of these:

| Where | What |
|---|---|
| PostgreSQL | `unified_insert_journal_entry` — check constraint on `p_entry_type` |
| PostgreSQL | Each type-specific table insert logic inside the stored proc |
| `EntryDashboard.jsx:309` | The button list: `['bill', 'cash', 'stock', 'gold', 'remarks']` |
| `EntryDashboard.jsx:renderFields()` | Switch cases for 'bill', 'cash', 'stock', 'gold', 'remarks' |
| `Accounts.jsx:computeJournalMetrics()` | `e.entry_type === "remarks"`, `e.entry_type === "bill"`, `e.entry_type === "cash"` |
| `accountsMath.jsx` | Same checks — `"bill"`, `"cash"`, `"remarks"` |
| `useRowEditing.jsx` | Passes table name as `entry_type` — must be a valid entry type |

### Column Names Hardcoded in Frontend

If you rename any of these DB columns, you must update the corresponding frontend code:

| Column | Table | Used In | How |
|---|---|---|---|
| `gstin` | all tables | everywhere | GSTIN is the universal customer key |
| `entry_type` | journal | Accounts.jsx, accountsMath.jsx | `e.entry_type === "bill"` etc. |
| `is_debit` | journal | Accounts.jsx, accountsMath.jsx, EntryDashboard | `e.is_debit`, `form.is_debit` |
| `amount` | journal | Accounts.jsx, accountsMath.jsx | `e.amount` |
| `bank` | journal, bill, cash | Accounts.jsx, accountsMath.jsx, EntryDashboard | `e.bank`, `form.bank` |
| `dated` | journal | Accounts.jsx, queries.py filter | `e.dated`, date range filter |
| `id` | all tables | ViewTables2, useRowEditing | Used for update/delete |
| `entry_id` | journal | useRowEditing, delete endpoint | `row.id` passed as `entry_id` |
| `wt` | bill | Bill.jsx (totals), EntryDashboard, useBillSubmit | `item.wt`, `form.wt` |
| `rate` | bill | Bill.jsx (totals), EntryDashboard, useBillSubmit | `item.rate`, `form.rate` |
| `name` | customer_details | useCustomers, CreateCustomer, Accounts | `c.name`, `customer.name` |
| `phone` | customer_details | useCustomers, EntryDashboard dropdown | `c.phone` |
| `address` | customer_details | EntryDashboard display | `customer.address` |
| `purity` | bill, stock, gold | EntryDashboard quick buttons | `form.purity` |
| `total_weight` | bill_credit_summary | Stock.jsx | `row.total_weight` |
| `average_rate` | bill_credit_summary | Stock.jsx | `row.average_rate` |
| `last_updated` | bill_credit_summary | Stock.jsx | `row.last_updated` |

### API Base URL
Hardcoded in one place only: `frontend/src/api/index.jsx`
```js
const API_BASE = 'http://localhost:5003/api/queries';
```
Change here if the backend port or path changes.

### Password for `/free` endpoint
Hardcoded in `backend/app/routes/queries.py`:
```python
REQUIRED_PASSWORD = "mdkjpass"
```

---

## 5. Change Impact Scenarios

### Scenario A: Add a new parameter to a stored procedure

**Example:** Add `p_color` to `unified_insert_journal_entry`.

| Layer | Files to Update |
|---|---|
| Database | `unified_insert_journal_entry`, `unified_update_journal_entry`, `unified_delete_journal_entry` (if applicable) |
| Backend | `services/queries.py` → `unified_insert_journal_entry()`, `unified_update_journal_entry()`, `batch_insert_journal_entries()` — add `color` to named param dict |
| Frontend | `EntryDashboard.jsx` — add form field + `form.color` in payload; `useBillSubmit.jsx` — add to bill payload if used in bills |

---

### Scenario B: Rename a stored procedure parameter

**Example:** Rename `p_wt` → `p_weight_bill` in stored proc.

| Layer | Files to Update |
|---|---|
| Database | All 3 stored procs |
| Backend | `services/queries.py` — update the 4 functions that use named param `:wt` |
| Frontend | `EntryDashboard.jsx` — `form.wt` field name sent to API (backend maps this, so may be fine if backend aliased) |

---

### Scenario C: Change stored procedure return structure

**Example:** Add a 7th return column, or reorder existing columns.

| Layer | Files to Update |
|---|---|
| Database | Stored procs — change RETURNS structure |
| Backend | `services/queries.py` — all 4 functions parse `row[0]` through `row[5]` by position. Update the dict: `{"journal_ts": row[0], "entry_type": row[1], ...}` |
| Frontend | If response field names change — `useBillSubmit.jsx` reads `result.entry_id`; `EntryDashboard.jsx` checks `status` only |

---

### Scenario D: Add a new entry type (e.g. `'exchange'`)

| Layer | Files to Update |
|---|---|
| Database | New table for `exchange` rows; extend all 3 stored procs to handle `'exchange'` case |
| Backend | Nothing — the generic service layer doesn't care about entry type |
| Frontend | `EntryDashboard.jsx:309` — add `'exchange'` to button list; `EntryDashboard.jsx:renderFields()` — add new case; `Accounts.jsx:computeJournalMetrics()` — add if exchange needs special aggregation; `accountsMath.jsx` — same |

---

### Scenario E: Rename a table column (e.g. `journal.amount` → `journal.total`)

| Layer | Files to Update |
|---|---|
| Database | `ALTER TABLE journal RENAME COLUMN amount TO total` + update stored procs that INSERT into journal |
| Backend | `services/queries.py:run_paginated_query()` — no change (dynamic) |
| Frontend | `Accounts.jsx` — `e.amount` (multiple places); `accountsMath.jsx` — `e.amount` and `toNum(e.amount)` |

---

### Scenario F: Rename `customer_details.gstin` column

This is the most destructive change. GSTIN is the primary key and universal FK across all tables.

| Layer | Files to Update |
|---|---|
| Database | Rename column in customer_details + ALL FK constraints in bill, cash, stock, gold, remarks, journal |
| Backend | `services/queries.py:get_table_data()` — the `gstin` filter param from frontend would break |
| Frontend | `useCustomers.jsx` reads `c.gstin`; `Accounts.jsx` reads `c.gstin`, filters by `e.gstin`; `EntryDashboard.jsx` uses `selectedCustomer.gstin`; `useBillSubmit.jsx`; `CreateCustomer.jsx` form field; `api/index.jsx:fetchByGSTIN()` URL param |

---

### Scenario G: Remove the GSTIN foreign key constraint

Goal: Allow entries with a GSTIN not in `customer_details`.

| Layer | Files to Update |
|---|---|
| Database | `ALTER TABLE bill DROP CONSTRAINT ...` (and same for cash, stock, gold, remarks, journal) |
| Backend | Nothing |
| Frontend | Nothing — GSTIN is still used as a string identifier. Dropdown still pulls from `customer_details`. Entries with unknown GSTINs will still work. `Accounts.jsx` already handles this: shows "Unknown Party" for unregistered GSTINs |

---

### Scenario H: Change the backend port from 5003

| Layer | Files to Update |
|---|---|
| Backend | `docker-compose.yml` — port mapping |
| Frontend | `frontend/src/api/index.jsx:API_BASE` — only one place |

---

### Scenario I: Add a new column to the `bill` table (e.g. `color`)

| Layer | Files to Update |
|---|---|
| Database | `ALTER TABLE bill ADD COLUMN color TEXT`; extend stored proc to accept and insert `p_color` |
| Backend | `services/queries.py` — add `color` param to `unified_insert_journal_entry()` |
| Frontend | ViewTables/ViewTables2 will auto-show the column (no change needed for display); `EntryDashboard.jsx` — add `color` field + send in payload if users should enter it; `useBillSubmit.jsx` — add to bill payload if submitted from CreateBill |

---

### Scenario J: Add a new column to `customer_details` (e.g. `gst_type`)

| Layer | Files to Update |
|---|---|
| Database | `ALTER TABLE customer_details ADD COLUMN gst_type TEXT` |
| Backend | `insert_record()` is generic — automatically accepts new columns without code change |
| Frontend | `CreateCustomer.jsx` — add form field; `useCustomers.jsx` — new field will be returned automatically; update any place that displays customer info |

---

## 6. ViewTables Auto-Render Behavior

ViewTables2 (and ViewTables) dynamically render all columns returned by the API. You do NOT need to update ViewTables when:
- Adding a new column to a table (it will auto-appear)
- Changing column order (renders in DB order)

You DO need to update ViewTables if:
- The `id` column is renamed (used for edit/delete `entry_id`)
- The table has no `id` column (sort defaults to first column)

---

## 7. Summary: Files That Must Always Change Together

| Change | Always touch these files together |
|---|---|
| Stored proc parameter added/removed | `services/queries.py` (4 functions) + form in `EntryDashboard.jsx` + `useBillSubmit.jsx` |
| Stored proc return reordered | `services/queries.py` (4 dicts with row[0]–row[5]) |
| New entry type string | PostgreSQL stored procs + `EntryDashboard.jsx` buttons + `renderFields()` + `Accounts.jsx` + `accountsMath.jsx` |
| `journal` column renamed | `Accounts.jsx` + `accountsMath.jsx` + `queries.py` if used in filter |
| `customer_details` column renamed | `useCustomers.jsx` + `CreateCustomer.jsx` + `Accounts.jsx` + `EntryDashboard.jsx` |
| `bill_credit_summary` column renamed | `Stock.jsx` + `Summary.jsx` (via ViewTables auto-render, only explicit field access in Stock.jsx) |
| Backend port changed | `docker-compose.yml` + `api/index.jsx:API_BASE` |
| Entry type fields changed (e.g. bill gets new tax field) | DB stored proc + `services/queries.py` + `EntryDashboard.jsx:renderFields()` + `useBillSubmit.jsx` payload |
