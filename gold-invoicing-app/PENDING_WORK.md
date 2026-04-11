# Pending Work

Tracks incomplete or deferred features. Each entry includes what's done, what's missing, and what files need touching when it's time to complete it.

---

## 1. `payment_type` — Backend Implementation

**Status:** Frontend complete, backend pending.

**What's done:**
- `billHeader.paymentType` added to `useBillState.js` (default `''`, restored from `editData.payment_type` on edit)
- Payment Type dropdown in `CustomerForm.jsx` (options: Cash, UPI, Credit Card, Debit Card, Bank Transfer, Cheque)
- Shown conditionally in `BillInfo.jsx` (CreateBill live preview) — hidden when empty
- Shown conditionally in `Bill.jsx` print area and history list badge — hidden when empty/null

**What's missing:**

1. **DB schema** — `payment_type` column does not exist yet:
   ```sql
   -- Run on both rajsi and mdkj databases
   ALTER TABLE bill ADD COLUMN payment_type VARCHAR(30);
   ```
   Also update `schema_rajsi.sql` and `schema_mdkj.sql` dump files.

2. **Backend `insert_full_bill()`** in `services/queries.py`:
   - Extract from bill_header: `payment_type = bill_header.get("paymentType") or None`
   - Pass to every `INSERT INTO bill (...)` row as `:payment_type`

3. **Frontend `useBillSubmit.js`** — `billHeader` is already passed as-is to `submitBill()`, so `paymentType` will flow through automatically once the backend reads it. No change needed unless the backend expects snake_case — in that case map it in the payload build step.

**Files to touch when completing:**
- `gold-invoicing-app/backend/app/services/queries.py` — `insert_full_bill()`
- `schema_rajsi.sql`, `schema_mdkj.sql` — ADD COLUMN
- Run `ALTER TABLE` on live `gold_pg` container for both DBs

---

## 2. Journal Entry Edit — `dated` Field Not Updating

**Status:** Known regression, deferred.

**Context:** In `update_record_by_id` (queries.py), date parsing was removed (`dated = None`) to avoid nulling the field on update. As a side effect, if a user edits a journal entry and changes the date, the new date is silently ignored — the DB keeps the old value.

**Fix needed:**
- Restore date parsing but only apply if `dated` is actually present in the update payload
- Or: pass `dated` as a string and let SQLAlchemy/Postgres cast it
- File: `gold-invoicing-app/backend/app/services/queries.py` — `update_journal_entry()`

---

## 3. `update_record_by_id` — Tables Without `id` Column

**Status:** Partial regression, deferred.

**Context:** The `_TABLE_PK` map was removed (2026-04-11). Now `update_record_by_id` always uses `WHERE id = :record_id`. Tables that use a non-`id` primary key (`customer_details` uses `cust_id`, `remarks` uses `remark_id`) will fail silently or error when updated via this function.

**Fix needed:**
- Either restore a minimal PK map for the affected tables
- Or ensure those tables are never updated via `update_record_by_id` (they have dedicated endpoints)
- Verify: `customer_details` and `remarks` edit flows in ViewTables — confirm they use the correct endpoint

---
