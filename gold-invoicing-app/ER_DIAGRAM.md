# Database ER Diagram
**App:** Gold Invoicing App
**Branch:** rajsi
**Schema:** Restructured (2026-03-14)

---

```
╔══════════════════════════════════════════════════════════════════════════════════════════╗
║                     GOLD INVOICING APP — ER DIAGRAM (RESTRUCTURED)                       ║
╚══════════════════════════════════════════════════════════════════════════════════════════╝

┌──────────────────────────┐
│     customer_details     │
├──────────────────────────┤
│ PK  cust_id  VARCHAR(50) │◄──────────────────────────────────────────┐
│     name     VARCHAR     │                                            │ FK
│     phone    VARCHAR     │                                            │ (all tables)
│     address  TEXT        │
│     email    VARCHAR     │
│     gstin    VARCHAR     │
└──────────────────────────┘
         ▲
         │ BEFORE INSERT trigger
         │ generate_cust_id()
         │ → uses GSTIN if present, else NAME-N


┌──────────────────────────────────────────────────────────┐
│                          bill                             │
│              (one row per line item)                      │
├──────────────────────────────────────────────────────────┤
│ PK  id            SERIAL                                  │
│     bill_no       VARCHAR(20)   ← same on all rows       │
│     dated         DATE                                    │
│ FK  cust_id       VARCHAR(50) ──────────────────────────►│ customer_details
│     customer_name VARCHAR                                 │
│     description   TEXT                                    │
│     hsn_sac       VARCHAR                                 │
│     purity        VARCHAR                                 │
│     weight        NUMERIC(10,3)                           │
│     rate          NUMERIC(10,2)                           │
│     amount        NUMERIC(12,2) ← per-item (weight×rate) │
│     cgst_rate     NUMERIC(5,2)  ← bill-level, same on all rows │
│     sgst_rate     NUMERIC(5,2)  ← bill-level, same on all rows │
│     igst_rate     NUMERIC(5,2)  ← bill-level, same on all rows │
│     hallmarking   NUMERIC(10,2) ← bill-level, same on all rows │
│     is_debit      BOOLEAN                                 │
│     bank          BOOLEAN                                 │
│     created_at    TIMESTAMP                               │
└──────────────────────────────────────────────────────────┘
  IDX: bill_no, cust_id, dated

  ⚠️  Totals are NOT stored — computed at query time:
      taxable    = SUM(amount)
      cgst_amt   = SUM(amount) × MAX(cgst_rate) / 100
      sgst_amt   = SUM(amount) × MAX(sgst_rate) / 100
      hallmarking= MAX(hallmarking)
      grand_total= taxable + cgst_amt + sgst_amt + igst_amt + hallmarking


┌─────────────────────────┐   ┌─────────────────────────┐   ┌─────────────────────────┐
│          cash           │   │          stock           │   │         remarks         │
├─────────────────────────┤   ├─────────────────────────┤   ├─────────────────────────┤
│ PK  id       SERIAL     │   │ PK  id          SERIAL   │   │ PK  remark_id  SERIAL   │
│     dated    DATE       │   │     dated       DATE     │   │     remark     TEXT     │
│     amount   NUMERIC    │   │     purity      VARCHAR  │   │     dated      DATE     │
│     bank     BOOLEAN    │   │     weight      NUMERIC  │   │ FK  cust_id    VARCHAR ─┤►customer_details
│     is_debit BOOLEAN    │   │     rate        NUMERIC  │   └─────────────────────────┘
│ FK  cust_id  VARCHAR ───┤►  │     amount      NUMERIC  │
│             customer_   │   │     description TEXT     │   ← remarks can now be
│             details     │   │     bank        BOOLEAN  │     INSERTed, UPDATEd,
└─────────────────────────┘   │     is_debit    BOOLEAN  │     and DELETEd
                              │ FK  cust_id     VARCHAR ─┤►customer_details
                              └─────────────────────────┘
                              ← absorbs old gold table
                                (rate, amount, description
                                 added from gold)


         ╔═══════════════════════════════════════════════════════════════════╗
         ║                           journal                                 ║
         ╠═══════════════════════════════════════════════════════════════════╣
         ║ PK  id          TIMESTAMP  ← NOW() + random ms (collision guard) ║
         ║     entry_type  VARCHAR    CHECK IN ('stock','bill',              ║
         ║                                      'remarks','cash')            ║
         ║     entry_id    INTEGER    ← PK of source row (NULL for bills)   ║
         ║     bill_no     VARCHAR    ← bill identifier (NULL for non-bills)║
         ║     amount      NUMERIC                                           ║
         ║     dated       DATE                                              ║
         ║     bank        BOOLEAN                                           ║
         ║     is_debit    BOOLEAN                                           ║
         ║ FK  cust_id     VARCHAR  ──────────────────────────► customer_details
         ╚═══════════════════════════════════════════════════════════════════╝
                  ▲         ▲         ▲         ▲
                  │         │         │         │
               (bill)    (cash)   (stock)   (remarks)

  Every insert/update/delete appends a new journal row — immutable audit log.
  Bills: entry_id = NULL, bill_no = 'RJ/25-26/001'
  Others: entry_id = source table PK, bill_no = NULL
  No FK constraints on entry_id/bill_no — soft references only.
```

---

## Relationship Summary

| From | Column | To | Type | Enforced? |
|---|---|---|---|---|
| `bill.cust_id` | VARCHAR(50) | `customer_details.cust_id` | FK | ✅ Hard constraint |
| `stock.cust_id` | VARCHAR(50) | `customer_details.cust_id` | FK | ✅ Hard constraint |
| `cash.cust_id` | VARCHAR(50) | `customer_details.cust_id` | FK | ✅ Hard constraint |
| `remarks.cust_id` | VARCHAR(50) | `customer_details.cust_id` | FK | ✅ Hard constraint |
| `journal.cust_id` | VARCHAR(50) | `customer_details.cust_id` | FK | ✅ Hard constraint |
| `journal.entry_id` | INTEGER | source table PK | Soft ref | ❌ No constraint |
| `journal.bill_no` | VARCHAR | `bill.bill_no` | Soft ref | ❌ No constraint |

---

## Tables Removed vs Old Schema

| Removed | Reason |
|---|---|
| `bill` (old single-row schema) | Replaced by restructured per-item `bill` table |
| `bill_details` | Renamed → `bill` |
| `bill_credit_summary` | Derived data — totals now computed via SUM queries |
| `gold` | Merged into `stock` (added rate, amount, description columns) |
| `journal_entry` | Empty legacy table, never used |

---

## Stored Procedures & Triggers

| Name | Type | Purpose |
|---|---|---|
| `insert_journal(entry_type, ...)` | Function | INSERT for all 4 entry types → writes to source table + journal |
| `update_journal(entry_type, entry_id, ...)` | Function | UPDATE for cash/stock/remarks. Bill update rejected (delete+resubmit instead). |
| `delete_journal(entry_type, entry_id, bill_no)` | Function | DELETE for all 4 types. Bill: pass `bill_no` to delete all rows. |
| `generate_cust_id(name, gstin)` | Helper function | Returns GSTIN if present, else `NAME-N` |
| `trg_set_customer_cust_id` | Trigger function | Fires BEFORE INSERT ON `customer_details` → auto-generates `cust_id` |

---

## Journal Entry Capability Matrix

| Operation | stock | bill | cash | remarks |
|---|---|---|---|---|
| INSERT | ✅ | ✅ | ✅ | ✅ |
| UPDATE | ✅ | ❌ delete + resubmit | ✅ | ✅ |
| DELETE | ✅ | ✅ (by bill_no) | ✅ | ✅ |
