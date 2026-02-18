# Gold Invoicing App — Codebase Overview

A gold jewelry shop management system for a single shop. Handles billing, cash/stock/gold entries, customer accounts, and journal-based ledger tracking.

---

## Project Structure

```
gold-invoicing-app/
├── backend/          # Python Flask API
├── frontend/         # React + Vite UI
├── docker-compose.yml
├── gold_db_dump.sql  # Database snapshot
└── sampledata.sql    # Sample seed data
```

---

## Architecture

```
[React Frontend] → HTTP (Axios) → [Flask Backend] → [PostgreSQL DB]
      :5173 (dev)                      :5003              :5432
```

All financial writes go through PostgreSQL **stored procedures** (`unified_insert_journal_entry`, `unified_update_journal_entry`, `unified_delete_journal_entry`). The Flask layer just validates inputs and wraps DB calls in explicit transactions.

---

## Business Domain

### Entry Types
The app tracks 5 types of financial entries, all funneled through the `journal` table:

| Type | Stored in | Key fields |
|------|-----------|------------|
| `bill` | `bill` table | bill_no, wt (weight), rate, purity (e.g. 22CT), CGST/SGST/IGST |
| `cash` | `cash` table | cash_amount, bank (bool) |
| `stock` | `stock` table | weight, purity — finished jewelry pieces |
| `gold` | `gold` table | weight, purity — raw metal (bars/coins) |
| `remarks` | `remarks` table | remark_text — notes/annotations only |

### Debit / Credit
- `is_debit = true` → amount was **debited** (customer received goods or cash, amount leaves our account)
- `is_debit = false` → amount was **credited** to our account (we received payment)

### Journal as Central Ledger
Every financial event **always** creates a `journal` row. You cannot insert into `bill`, `cash`, `stock`, or `gold` directly — all writes go through `unified_insert_journal_entry` which atomically inserts into the type-specific table AND logs to `journal`.

### Customer Identity
Customers are identified by **GSTIN** (GST Identification Number). Currently GSTIN is a foreign key to `customer_details`. This FK constraint is planned to be loosened in future.

### Purity Format
Purity is stored as text in karat format: `18CT`, `18CT HUID`, `22CT`, `22CT HUID`, `99.5`, `99.99`, `HUID`.

### Hallmarking
A flat BIS government hallmarking fee charged per piece on bills.

---

## Running the App

```bash
# Start everything (DB + backend + frontend)
docker-compose up --build

# Database operations
docker exec -t gold_pg pg_dump -U postgres gold_db > gold_db_dump.sql   # dump
docker exec -it gold_pg psql -U postgres -d gold_db                       # psql shell
```

---

## Key Data Flow

```
User fills form (EntryDashboard or CreateBill)
  → POST /journal/entry (or /journal/entries for batch)
  → Flask: unified_insert_journal_entry(data)
  → BEGIN transaction
  → PostgreSQL: public.unified_insert_journal_entry(p_entry_type, p_gstin, ...)
      → validates input
      → inserts into bill/cash/stock/gold/remarks
      → inserts into journal
      → returns (journal_ts, entry_type, entry_id, amount, remark_id, is_debit)
  → COMMIT
  → Response to frontend
```

---

## Change Impact / Dependency Map

Before changing anything in any layer, read:
→ **[DEPENDENCY_MAP.md](DEPENDENCY_MAP.md)**

Covers: stored procedure signatures, API request/response shapes, hardcoded column names, and exactly which files must be updated together for every type of change.

---

## Per-Folder READMEs

- [backend/README.md](backend/README.md)
- [backend/app/README.md](backend/app/README.md)
- [frontend/src/README.md](frontend/src/README.md)
- [frontend/src/components/README.md](frontend/src/components/README.md)
- [frontend/src/pages/README.md](frontend/src/pages/README.md)
