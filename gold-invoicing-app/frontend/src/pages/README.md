# `pages/` — Page Components

Each file is a full page rendered by a route in `routes.jsx`.

---

## `Dashboard.jsx`
**Alias for `EntryDashboard`.** Just re-exports `EntryDashboard` as the default export. The `/` root route renders this.

---

## `EntryDashboard.jsx`
**Unified entry form for all financial entry types.**

This is the primary daily-use screen. The user:
1. Selects entry type (Bill / Cash / Stock / Gold / Remarks) via toggle buttons
2. Toggles Bank vs Cash transaction
3. Searches and selects a customer (typeahead dropdown, persisted to `sessionStorage`)
4. Picks a date (Today / Yesterday / Day Before Yesterday quick buttons)
5. Fills in type-specific fields (rendered by `renderFields()`)
6. Sees a live summary panel showing the final formatted amount + debit/credit direction
7. Hits Submit → shows a confirmation dialog before calling `insertUnifiedEntry()`
8. Optionally toggles "Show Recent Entries" to see the last 5 journal entries inline

**Type-specific fields:**
- `bill`: Bill No, Purity (quick buttons: 18CT/22CT/HUID variants), Weight (`wt`), Rate, CGST/SGST/IGST, Debit/Credit toggle
- `cash`: Cash Amount, "Convert to Lakhs" button (×100,000), Debit/Credit toggle
- `stock` / `gold`: Purity (same quick buttons), Weight, Debit/Credit toggle
- `remarks`: Textarea for remark text

**Live bill amount formula:**
```
amount = wt × rate × (1 + (cgst + sgst + igst) / 100)
```

**Note:** Uses `ViewTables` (v1) for the recent entries table. Migration to ViewTables2 is pending.

---

## `Accounts.jsx`
**Full accounts / ledger overview page.** Loads all customers and journal entries on mount, then computes metrics client-side.

**Sections:**
1. **Overall Ledger Summary** — totals across all customers: total credits, debits, net, bill total, cash total, bank total, non-bank total, remarks count, last activity date
2. **Top Parties by Bill Volume** — top 5 customers sorted by bill total (clickable rows)
3. **Customer Account Summary** — searchable table of all customers (search by name/phone/GSTIN), shows net balance, bills, cash, entry count, last date per customer. Capped at 50 visible rows
4. **Selected Customer Ledger** — clicking a customer shows their journal entries via `ViewTables` with filter controls (date range, entry type, debit/credit, bank/non-bank, min/max amount, suspicious-only flag)
5. **Quick Anomaly Watch** — flags suspicious entries: amount ≥ ₹1 crore, missing date, or remarks entry with an amount > 0

**State:** Loads up to 2000 customers and 5000 journal entries. All filtering/grouping is done in-memory with `useMemo`.

---

## `Bill.jsx`
Full bill history page. Reads from `bill_details` (all line items) and `customer_details`. Groups rows by `bill_no` into an accordion list sorted newest first.

**Features:**
- Overview metrics: total bills, unique customers (by `cust_id`), total bill value
- Expandable bill rows showing every line item with description, purity, HSN, weight, rate, amount
- Subtotals: taxable total, CGST, SGST, IGST, hallmarking, grand total per bill
- Per-bill **Print** button — renders a full printable bill (using `BillHeader` component and store info) to the browser print dialog
- Customer name fallback: `cust?.name` → `first.customer_name` → "Walk-in Customer"

---

## `Stock.jsx`
Stock overview using the **`bill_credit_summary`** database view (not the raw `stock` table). Shows:
- Overall metrics: total summary rows, total weight, weighted average rate, approximate stock value
- Per-purity breakdown — separate cards for Cash vs Bank channel showing weight, avg rate, value
- Raw stock movements table + computed summary table

---

## `Journal.jsx`
View page for the `journal` table. Uses **ViewTables2** (the current version). Shows the central ledger with full edit/delete/filter support.

---

## `CreateCustomerPage.jsx`
Page wrapper around the `CreateCustomer` component. Renders the customer creation form at `/create-customer`.

---

## `CustomView.jsx`
Password-protected SQL query editor at `/custom-view`. Allows running raw SELECT queries against the database via the `POST /free` endpoint.

**Features:**
- Password input (persisted in `sessionStorage`)
- Table name chips — click to auto-fill a `SELECT * FROM <table> LIMIT 50` query
- Preset query buttons (recent journal, today's entries, recent bills, monthly totals, etc.)
- SQL textarea with Tab → 2-space indent and `Ctrl+Enter` to run
- Results table with row count, query time, Copy CSV button
- Password: `mdkjpass` (same as the `/free` endpoint)
