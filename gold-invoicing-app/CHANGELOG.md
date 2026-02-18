# Changelog

All notable changes to the MDKJ Gold Invoicing App are logged here.
Entries are in reverse chronological order (newest first).

---

## 2026-02-18

### Docs — Update all READMEs and dependency map after cleanup
- Rewrote `backend/README.md` to reflect correct startup flow (`wsgi.py → app/__init__.py`)
- Updated `backend/app/README.md` directory tree (removed deleted files from docs)
- Removed docs for deleted frontend components (Sidebar, Header, DataTable, Dashboardx, FinCard, FinMetric, styles.jsx, AddEntry.jsx)
- Updated `DEPENDENCY_MAP.md` layer diagram to show only the 2 active blueprints

### Chore — Remove dead code and unused files (~99 files, ~24,500 lines removed)
**Backend deleted:**
- `backend/app.py` — shadowed by `app/` package, never loaded by wsgi.py
- `backend/app/_routes.py` — old route file, superseded by `routes/queries.py`
- `backend/app/models.py` — ORM models never used (app uses raw SQLAlchemy engine)
- `backend/app/routes/entries.py` — duplicate of journal logic, no frontend calls to `/api/entries/*`
- `backend/app/services/journal.py` — old service file, superseded by `services/queries.py`
- `backend/create.py`, `tester.py`, `create_backend_docs.py` — one-off utility scripts
- `backend/consolebackend.txt`, `backend/lsor`, `backend/app/output.txt` — scratch files
- `backend/docs_backend/` — stale auto-generated docs directory

**Frontend deleted:**
- `frontend copy/` — entire stale backup directory (83 files)
- `src/pages/AddEntry.jsx` — replaced by `EntryDashboard.jsx`
- `src/components/Dashboardx.jsx` — old dashboard prototype
- `src/components/DataTable.jsx` — root-level duplicate, real one lives in `ViewTables/`
- `src/components/Sidebar.jsx` — replaced by `NavBar.jsx`
- `src/components/finance/FinCard.jsx`, `FinMetric.jsx` — unused finance display components
- `src/components/Header.jsx` — replaced by `NavBar.jsx`
- `src/components/styles.jsx` — unused styles component

**Modified:**
- `backend/app/__init__.py` — removed `entries_bp` import and registration
- `backend/app/routes/__init__.py` — removed `entries_bp` reference

### Docs — Add codebase documentation and dependency map
- Created `CODEBASE.md` — top-level architecture overview with data flow and business domain notes
- Created `DEPENDENCY_MAP.md` — cross-layer dependency guide with stored procedure signatures, API shapes, change impact scenarios
- Created `backend/README.md`, `backend/app/README.md`
- Created `frontend/src/README.md`, `frontend/src/pages/README.md`, `frontend/src/components/README.md`

---

## 2026-02-18 — Cursor Fix & Misc Fixes

- `cdd96df` cursor fix 1
- `986307d` few more fixes

---

## 2026-02-16 — Create Bill Refactor

### Refactoring Create Bill (`5f863f9`)
- Split `CreateBill.jsx` into custom hooks: `useCustomers`, `useBillState`, `useBillCalculations`, `useBillSubmit`
- Split bill preview into sub-components: `BillHeader`, `BillInfo`, `ItemsTable`, `ItemRow`, `HallmarkingRow`, `BillTotals`, `BillFooter`, `BillControls`
- Other related commits: `3e62b5d`, `71c3616`

---

## 2026-01-12

- `8ecc493` Backed up old frontend (later deleted in cleanup)

---

## 2026-01-05

- `9b2c282` File cleanup pass
- `f9816ff` Fixes to Bills.jsx and Stock.jsx
- `03713bf` Miscellaneous changes

---

## 2026-01-04

- `af256a8` Range-based query support (`<col>_min` / `<col>_max`); fixed printing mechanism for tables
- `293bcc2` Refactored ViewTables.jsx into sub-components (`DataTable`, `DataRow`, `SmartSearchBar`, `FiltersPanel`)
- `f774455` Fixed table reload issue after edit/delete
- `0149df3` Miscellaneous fixes

---

## 2025-12-15

- `2e01c88` Testing changes
- `9518b31` Tables now show firm name instead of GSTIN

---

## 2025-12-14

- `cc9c5da` Skeuomorphic styling pass complete
- `7b70ba9` Fixed Accounts page styling
- `991e637` Added docs and generation scripts
- `98672bd` Removed unnecessary files

---

## 2025-10-29

- `d3bbe62` Added Summary page support (`bill_credit_summary` view)

---

## 2025-06-25

- `abb8132` Miscellaneous fixes
- `73d7bf2` Fixed CSS of bill
- `6db4ff7` Fixed customer loading issue
- `3cf8ef1` Fixed gold entry issue; added table printing; Accounts page prints correct tables
- `67a6c8a` Bill is fully working

---

## 2025-06-22–23

- `72c31d2` Working on print functionality
- `980cd2d` CSS near complete; Accounts tab + Create Bill remaining

---

## 2025-06-18

- `1b99321` Many bug fixes
- `cbf33ec` Fixed ViewTables
- `e4963b8` Made ViewTable rows inline-editable
- `c309993` Fixed NaN → null conversion from PostgreSQL; created per-table pages; styling

---

## 2025-06-17

- `f7df7e6` Unified entry dashboard working
- `d781716` Basic journal viewing working
- `c51490c` Entry page improvements

---

## 2025-06-16

- `15085ca` Bill creation working end-to-end
- `804da0f` Basic API ↔ frontend connection working
- `5fcd1c2` Frontend scaffolding

---

## 2025-06-15

- `1506f03` Frontend started
- `d36eebe` Backbone functions working through API
- `bac68ca` DB connected to Flask

---

## 2025-06-13

- `d8a236c` **Initial commit**

---

> **Note:** For code-level details of any change, use `git show <hash>` or `git log --stat`.
