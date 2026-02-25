# `src/` — React Frontend

React + Vite application. Runs on port 5173 (dev) or served statically in Docker.

---

## Directory Structure

```
src/
├── main.jsx                  # App entry point
├── routes.jsx                # All page routes
├── DarkModeContext.jsx       # Dark mode React context
├── api/
│   └── index.jsx             # Axios API client
├── pages/                    # Top-level page components
├── components/               # Shared + feature components
└── utils/                    # Helper functions
```

---

## `main.jsx`
React entry point. Mounts `<AppRoutes />` into the DOM. Wraps app in Bootstrap and any global providers.

---

## `routes.jsx`
Defines all client-side routes using React Router v6. Renders `<NavBar />` on every page.

| Path | Component | Description |
|------|-----------|-------------|
| `/` | `Dashboard` (= `EntryDashboard`) | Home — unified entry form |
| `/view/stock` | `Stock` | View stock table |
| `/view/bill` | `Bill` | Bill history with per-bill print |
| `/view/journal` | `Journal` | View journal table |
| `/create-bill` | `CreateBill` | Full multi-item bill creation with print |
| `/entry-dashboard` | `EntryDashboard` | Unified entry form (same as `/`) |
| `/accounts` | `Accounts` | Ledger overview + customer summaries |
| `/create-customer` | `CreateCustomerPage` | Add a new customer |
| `/view/summary` | `Summary` | Financial totals dashboard |
| `/custom-view` | `CustomView` | SQL query editor (password-protected) |

---

## `DarkModeContext.jsx`
React context that provides a `darkMode` boolean and toggle function. Wrap components in `<DarkModeProvider>` to use.

---

## `api/index.jsx`
Central Axios API client. All HTTP calls go through here. Base URL: `http://localhost:5003/api/queries`.

**Exports:**

| Function | Method | Path | Purpose |
|----------|--------|------|---------|
| `insertUnifiedEntry(data)` | POST | `/journal/entry` | Insert any type of entry |
| `fetchAll(table, params)` | GET | `/<table>/all` | Fetch paginated rows from any table |
| `fetchByGSTIN(table, gstin)` | GET | `/<table>/customer/<gstin>` | Fetch by GSTIN |
| `addRecord(table, data)` | POST | `/<table>/add` | Direct insert (for customer_details etc.) — returns `{ status, data: row }` |
| `submitBill(billHeader, items, totals)` | POST | `/bill/submit` | Submit a full multi-item bill |
| `fetchTableSchema(table)` | GET | `/<table>/schema` | Get column metadata |
| `updateRecord(table, data)` | POST | `/journal/update` | Update an entry (passes `entry_type` + `entry_id`) |
| `deleteRecord(table, id, remark_text)` | POST | `/journal/delete` | Delete an entry |
| `createCustomer(customerData)` | POST | `/customer_details/add` | Insert a new customer |
| `sanitizeResponse(data)` | — | — | Converts NaN numbers to null |
| `fetchAllSanitized(table, params)` | — | — | `fetchAll` + `sanitizeResponse` |
| `check(table, data)` | — | — | Debug wrapper for `updateRecord` (logs to console) |

---

## `utils/`

### `utils/formatters.jsx`
Low-level formatting helpers used across components:
- `toNum(v)` / `safeNum(v)` — safely converts to number, returns 0 for NaN/null
- `formatINR(n)` — formats as Indian Rupees: `₹1,00,000.00`
- `isoDate(d)` — converts any date to `YYYY-MM-DD` string
- `maxDate(a, b)` — returns the later of two ISO date strings

### `utils/accountsMath.jsx`
Business logic for computing financial summaries from journal entries:

- `computeJournalMetrics(entries)` — aggregates all journal entries into: `totalCredits`, `totalDebits`, `net`, `billTotal`, `cashTotal`, `bankTotal`, `nonBankTotal`, `remarksCount`, `lastDated`
- `computeCustomerSummaries(customers, journalEntries)` — builds per-customer summary by joining customers + journal on GSTIN. Handles unknown GSTINs (shows as "Unknown Party")
- `findSuspiciousJournal(entries)` — flags entries where: amount ≥ ₹1 crore, missing date, or remarks entry has an amount

> Note: `Accounts.jsx` has these same functions inlined locally (duplication). `accountsMath.jsx` is the extracted/shared version — prefer using this one going forward.
