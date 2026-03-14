# DB Restructure — Changes Reference
**Date:** 2026-03-14
**Branch:** rajsi
Use this as a cheat sheet when updating the backend and frontend after applying `db_restructure.sql`.

---

## Tables

### Dropped (do not reference these anywhere)
| Table | Why |
|---|---|
| `bill` (old schema) | Old single-row-per-bill table. Replaced by new `bill` (was `bill_details`). |
| `bill_credit_summary` | Computed on demand from `bill` table instead. |
| `gold` | Merged into `stock`. |
| `journal_entry` | Empty legacy table, never used. |

### Renamed
| Old name | New name |
|---|---|
| `bill_details` | `bill` |

### Kept (with changes)
| Table | What changed |
|---|---|
| `customer_details` | Dropped `id SERIAL` — only `cust_id VARCHAR(50)` as PK now |
| `bill` (was `bill_details`) | Dropped: `cgst_amount`, `sgst_amount`, `igst_amount`, `grand_total`. Fixed: `cgst_rate`/`sgst_rate`/`igst_rate` now stored correctly (were always 0 before). |
| `stock` | Added: `rate NUMERIC(10,2)`, `amount NUMERIC(12,2)`, `description TEXT`. Dropped: `gstin`. |
| `cash` | Dropped: `gstin`. |
| `remarks` | Dropped: `gstin`. Added: `dated DATE`. |
| `journal` | Dropped: `gstin`, `remark_id`. Added: `bill_no VARCHAR(20)`. Updated CHECK: removed `'gold'`. |

---

## Column-by-Column Changes

### `customer_details`
| Column | Status | Notes |
|---|---|---|
| `id` | ❌ DROPPED | Was SERIAL UNIQUE. Gone. |
| `cust_id` | ✅ Kept — now sole PK | VARCHAR(50), trigger-generated |
| `name`, `phone`, `address`, `email`, `gstin` | ✅ Unchanged | |

### `bill` (was `bill_details`)
| Column | Status | Notes |
|---|---|---|
| `id` | ✅ Kept | SERIAL PK |
| `bill_no` | ✅ Kept | VARCHAR(20) |
| `dated` | ✅ Kept | |
| `cust_id` | ✅ Kept | FK → `customer_details(cust_id)` |
| `customer_name` | ✅ Kept | |
| `description` | ✅ Kept | |
| `hsn_sac` | ✅ Kept | |
| `purity` | ✅ Kept | |
| `weight` | ✅ Kept | per-item |
| `rate` | ✅ Kept | per-item |
| `amount` | ✅ Kept | per-item taxable amount |
| `cgst_rate` | ✅ Kept — NOW STORED CORRECTLY | bill-level rate, same on all rows of a bill |
| `sgst_rate` | ✅ Kept — NOW STORED CORRECTLY | bill-level rate, same on all rows of a bill |
| `igst_rate` | ✅ Kept — NOW STORED CORRECTLY | bill-level rate, same on all rows of a bill |
| `hallmarking` | ✅ Kept | bill-level, same on all rows |
| `is_debit` | ✅ Kept | |
| `bank` | ✅ Kept | |
| `created_at` | ✅ Kept | |
| `cgst_amount` | ❌ DROPPED | Compute instead: `SUM(amount) * MAX(cgst_rate) / 100` |
| `sgst_amount` | ❌ DROPPED | Compute instead: `SUM(amount) * MAX(sgst_rate) / 100` |
| `igst_amount` | ❌ DROPPED | Compute instead: `SUM(amount) * MAX(igst_rate) / 100` |
| `grand_total` | ❌ DROPPED | Compute instead: see formula below |

**Bill totals formula — SQL:**
```sql
SELECT
  bill_no,
  SUM(amount)                                                         AS taxable_total,
  SUM(amount) * MAX(cgst_rate) / 100                                  AS cgst_amount,
  SUM(amount) * MAX(sgst_rate) / 100                                  AS sgst_amount,
  SUM(amount) * MAX(igst_rate) / 100                                  AS igst_amount,
  MAX(hallmarking)                                                    AS hallmarking,
  SUM(amount) * (1 + MAX(cgst_rate)/100 + MAX(sgst_rate)/100
               + MAX(igst_rate)/100) + MAX(hallmarking)              AS grand_total
FROM bill
WHERE bill_no = ?
GROUP BY bill_no;
```

**Bill totals formula — JavaScript (for frontend):**
```js
const taxableTotal = items.reduce((s, i) => s + (parseFloat(i.amount) || 0), 0);
const cgstRate    = parseFloat(items[0]?.cgst_rate || 0);
const sgstRate    = parseFloat(items[0]?.sgst_rate || 0);
const igstRate    = parseFloat(items[0]?.igst_rate || 0);
const hallmarking = parseFloat(items[0]?.hallmarking || 0);
const cgst_amount = taxableTotal * cgstRate / 100;
const sgst_amount = taxableTotal * sgstRate / 100;
const igst_amount = taxableTotal * igstRate / 100;
const grand_total = taxableTotal + cgst_amount + sgst_amount + igst_amount + hallmarking;
```

### `stock`
| Column | Status | Notes |
|---|---|---|
| `id`, `dated`, `purity`, `weight`, `bank`, `is_debit`, `cust_id` | ✅ Unchanged | |
| `rate` | ✅ NEW | NUMERIC(10,2), default 0 |
| `amount` | ✅ NEW | NUMERIC(12,2), default 0 |
| `description` | ✅ NEW | TEXT |
| `gstin` | ❌ DROPPED | |

### `cash`
| Column | Status |
|---|---|
| `id`, `dated`, `amount`, `bank`, `is_debit`, `cust_id` | ✅ Unchanged |
| `gstin` | ❌ DROPPED |

### `remarks`
| Column | Status |
|---|---|
| `remark_id`, `remark`, `cust_id` | ✅ Unchanged |
| `dated` | ✅ NEW — `DATE DEFAULT CURRENT_DATE` |
| `gstin` | ❌ DROPPED |

### `journal`
| Column | Status | Notes |
|---|---|---|
| `id` (TIMESTAMP PK), `entry_type`, `entry_id`, `amount`, `dated`, `bank`, `is_debit`, `cust_id` | ✅ Unchanged | |
| `bill_no` | ✅ NEW | VARCHAR(20). Populated when `entry_type='bill'`. `entry_id` is NULL for bills. |
| `gstin` | ❌ DROPPED | |
| `remark_id` | ❌ DROPPED | Was FK to remarks. Removed. |
| `entry_type CHECK` | ✅ UPDATED | Was `('stock','gold','bill','remarks','cash')`. Now `('stock','bill','remarks','cash')`. |

---

## Stored Procedures

### Dropped
| Function | Reason |
|---|---|
| `unified_insert_journal_entry()` | Renamed → `insert_journal()` |
| `unified_update_journal_entry()` | Renamed → `update_journal()` |
| `unified_delete_journal_entry()` | Renamed → `delete_journal()` |
| `update_bill_credit_summary()` + trigger | Table dropped |
| `log_journal_entry()` | Legacy, never called |
| `update_cash_entry()` | Legacy, never called |
| `delete_cash_entry()` | Legacy, never called |

### Renamed + Changed
| Old | New | Key changes |
|---|---|---|
| `unified_insert_journal_entry()` | `insert_journal()` | Removed `gold` case. `stock` now stores `rate`/`amount`/`description`. `bill`: only writes journal row (Python inserts bill table rows). Removed all `gstin` params. |
| `unified_update_journal_entry()` | `update_journal()` | Removed `gold` case. Remarks no longer immutable — can now be updated. `stock` updates `rate`/`amount`/`description`. Removed `gstin`. |
| `unified_delete_journal_entry()` | `delete_journal()` | Removed `gold` case. Added `remarks` case (was broken before). `bill`: deletes all rows `WHERE bill_no = p_bill_no`. Removed `gstin`. |

### New Signatures

```sql
-- INSERT: handles cash / stock / remarks / bill
insert_journal(
    p_entry_type  VARCHAR,                 -- 'cash' | 'stock' | 'remarks' | 'bill'
    p_cust_id     VARCHAR  DEFAULT NULL,
    p_is_debit    BOOLEAN  DEFAULT NULL,   -- required for cash / stock / bill
    p_dated       DATE     DEFAULT CURRENT_DATE,
    p_bank        BOOLEAN  DEFAULT FALSE,
    p_remark_text TEXT     DEFAULT NULL,   -- required for remarks
    p_bill_no     TEXT     DEFAULT NULL,   -- required for bill
    p_purity      TEXT     DEFAULT NULL,   -- for stock
    p_weight      NUMERIC  DEFAULT NULL,   -- for stock
    p_rate        NUMERIC  DEFAULT NULL,   -- for stock
    p_amount      NUMERIC  DEFAULT NULL,   -- stock amount / cash amount / bill grand_total
    p_description TEXT     DEFAULT NULL    -- for stock
)

-- UPDATE: handles cash / stock / remarks  (bill = delete + re-insert via Python)
update_journal(
    p_entry_type  VARCHAR,
    p_entry_id    INTEGER,                 -- source table PK
    p_cust_id     VARCHAR  DEFAULT NULL,
    p_is_debit    BOOLEAN  DEFAULT NULL,
    p_dated       DATE     DEFAULT NULL,
    p_bank        BOOLEAN  DEFAULT NULL,
    p_remark_text TEXT     DEFAULT NULL,
    p_purity      TEXT     DEFAULT NULL,
    p_weight      NUMERIC  DEFAULT NULL,
    p_rate        NUMERIC  DEFAULT NULL,
    p_amount      NUMERIC  DEFAULT NULL,
    p_description TEXT     DEFAULT NULL
)

-- DELETE: handles cash / stock / remarks / bill
delete_journal(
    p_entry_type  VARCHAR,
    p_entry_id    INTEGER  DEFAULT NULL,   -- for cash / stock / remarks
    p_bill_no     TEXT     DEFAULT NULL    -- for bill (deletes all rows with this bill_no)
)
```

### Kept Unchanged
| Function |
|---|
| `generate_cust_id()` |
| `trg_set_customer_cust_id()` |
| TRIGGER `trg_customer_cust_id` BEFORE INSERT ON `customer_details` |

---

## Backend (Python) Changes

**File:** `backend/app/services/queries.py`

| Function | Change |
|---|---|
| `unified_insert_journal_entry()` | Rename → `insert_journal_entry()`. Remove `gold` handling. Remove gstin params. |
| `unified_update_journal_entry()` | Rename → `update_journal_entry()`. Remove `gold` handling. Remove gstin. |
| `unified_delete_journal_entry()` | Rename → `delete_journal_entry()`. Fix remarks. Pass `p_bill_no` for bills. |
| `insert_full_bill()` | Remove INSERT to old `bill` table. Now stores `cgst_rate`/`sgst_rate`/`igst_rate` correctly. Stop storing `cgst_amount`/`sgst_amount`/`igst_amount`/`grand_total` in bill rows. Pass `grand_total` to journal insert as `amount`. |
| `get_table_data()` | Fix mutable default args: change `filters=[]` → `filters=None`, `params={}` → `params=None` |
| `run_paginated_query()` | Fix mutable default args: change `params={}` → `params=None` |
| `batch_insert_journal_entries()` | Fix UnboundLocalError: add `i = -1` before the for loop |
| Debug print | Remove `print("hah", ...)` at line ~136 |
| Dead code | Remove commented-out block lines 786–1570 (~800 lines) |

**File:** `backend/app/routes/queries.py`

| Change |
|---|
| Remove `GET /<table>/customer/<gstin>` route (calls undefined `get_data_by_gstin`) |
| Move hardcoded password to env var: `os.environ.get("FREE_QUERY_PASSWORD", "mdkjpass")` |
| Add table allowlist: `ALLOWED_TABLES = {'bill', 'cash', 'stock', 'journal', 'customer_details', 'remarks'}` |

---

## Frontend Changes

**File:** `frontend/src/pages/Bill.jsx`

| Change |
|---|
| Line 30: `fetchAll("bill_details", ...)` → `fetchAll("bill", ...)` |
| In `groupedBills` useMemo: compute `grand_total`, `cgst_amount`, etc. from items using JS formula above instead of reading from `first.grand_total` |

**File:** `frontend/src/hooks/useBillState.js`

| Change |
|---|
| Edit mode: read `cgst_rate` directly from `item.cgst_rate` (now correctly stored) instead of back-calculating from amounts |

---

## No Changes Needed
- `frontend/src/hooks/useBillSubmit.js` — already sends `taxRates.cgst/sgst/igst`; backend just needs to store them correctly now
- `frontend/src/hooks/useBillCalculations.js`
- `frontend/src/components/bill/*`
- `backend/app/__init__.py`
- `backend/app/db.py`
- `backend/app/routes/customer.py`
