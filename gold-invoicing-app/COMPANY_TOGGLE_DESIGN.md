# On-the-Fly Company Toggle — Design Document

**Context:** Single operator, two companies (Rajsi Art Jewels + MDKJ Jewellers), same codebase.
**Goal:** Switch between companies instantly from the UI — no terminal commands, no restart.
**Current state:** `switch.sh` + backend restart required every time. `VITE_*` store info
is baked at dev-server start (Vite reads env vars once on boot), so the frontend doesn't
actually reflect the company without restarting the dev server too.

---

## 1. Database Strategy

Both companies must be **completely isolated** — separate bills, separate customers, separate
stock, separate journal. Two approaches are viable:

---

### Option A — Two databases in one PostgreSQL instance (RECOMMENDED)

```
gold_pg (single container)
├── gold_db_rajsi   ← all Rajsi data
└── gold_db_mdkj    ← all MDKJ data
```

Already exists today. No migration needed.

The backend holds **two SQLAlchemy connection pools** simultaneously, one per DB.
Each incoming request includes a header (`X-Company: rajsi` or `X-Company: mdkj`),
and the Flask layer picks the right pool.

**Pros:**
- Both DBs already exist and are fully populated
- One PostgreSQL container to manage
- Fully isolated — a bug in one company's data cannot touch the other
- Schema can diverge independently per company in the future

**Cons:**
- Backend needs a small refactor (dual engine instead of single engine)
- Two connection pools in memory (negligible on a local machine)

---

### Option B — Two PostgreSQL schemas in one database

```
gold_db (single DB)
├── rajsi.*  (all tables live under rajsi schema)
└── mdkj.*   (all tables live under mdkj schema)
```

Backend sets `search_path = rajsi` or `search_path = mdkj` per request.

**Pros:** One DB, one backup, slightly easier administration.

**Cons:**
- Requires a non-trivial migration from current two-DB setup
- Stored procedures must also be schema-qualified or duplicated per schema
- A runaway query can accidentally touch the wrong schema if search_path isn't set cleanly
- Not worth the migration effort given Option A already works

**Verdict: Stick with Option A (two databases).**

---

### Option C — Two separate docker-compose stacks (NOT recommended for toggle)

Run the entire stack twice: ports 5173+5003 for Rajsi, ports 5174+5004 for MDKJ.
Two browser tabs. No code changes at all.

Fine as a stopgap but this is NOT a toggle — it's just two separate apps open at once.
Mental overhead is high, no shared UI state, easy to accidentally submit to wrong company.

---

## 2. Backend Changes (for Option A)

### 2a. Dual connection pool

**File: `backend/app/db.py`**

```python
import os
from sqlalchemy import create_engine

# Build one engine per company at startup — they stay alive for the process lifetime.
# Each gets its own connection pool (default pool_size=5).
COMPANY_ENGINES = {
    'rajsi': create_engine(os.environ['DATABASE_URL_RAJSI'], pool_pre_ping=True),
    'mdkj':  create_engine(os.environ['DATABASE_URL_MDKJ'],  pool_pre_ping=True),
}
VALID_COMPANIES = set(COMPANY_ENGINES.keys())

def get_db_connection(company='rajsi'):
    if company not in VALID_COMPANIES:
        raise ValueError(f"Unknown company: {company}")
    return COMPANY_ENGINES[company].connect()
```

**New env vars needed** (replace single `DATABASE_URL`):
```
DATABASE_URL_RAJSI=postgresql://postgres:mysecret@db:5432/gold_db_rajsi
DATABASE_URL_MDKJ=postgresql://postgres:mysecret@db:5432/gold_db_mdkj
```

### 2b. Company middleware

**File: `backend/app/__init__.py`**

```python
from flask import g, request

@app.before_request
def set_active_company():
    company = request.headers.get('X-Company', 'rajsi').lower().strip()
    g.company = company if company in ('rajsi', 'mdkj') else 'rajsi'
```

### 2c. Thread the company through every DB call

Every function that calls `get_db_connection()` needs to accept and pass `g.company`:

```python
# Before
conn = get_db_connection()

# After
from flask import g
conn = get_db_connection(g.company)
```

This is the largest part of the backend change. There are roughly 10–15 call sites in
`services/queries.py` and `routes/queries.py`.

### 2d. `.env` changes

Keep both URLs in `.env` (and both `.env.rajsi` / `.env.mdkj` for reference):

```
DATABASE_URL_RAJSI=postgresql://postgres:mysecret@db:5432/gold_db_rajsi
DATABASE_URL_MDKJ=postgresql://postgres:mysecret@db:5432/gold_db_mdkj
```

The single `DATABASE_URL` variable can be removed — the backend no longer needs it.

---

## 3. Frontend Changes

### 3a. Company config — move out of VITE env vars

`VITE_*` env vars are baked at Vite build/dev-server start time. They **cannot change at
runtime** — switching companies without restarting the dev server will not change
`import.meta.env.VITE_STORE_NAME`. So the store config must move to a JS object.

**New file: `frontend/src/constants/companies.js`**

```js
export const COMPANIES = {
  rajsi: {
    key:          'rajsi',
    label:        'Rajsi Art Jewels',
    storeName:    'Rajsi Art Jewels',
    address:      '381/5A/5D, Meerapur, Prayagraj, Uttar Pradesh 211003',
    phone:        '+91-9519568171',
    email:        'rajsiartjewel@gmail.com',
    gstin:        '09GXHPS8208A1Z9',
    thankYou:     'Thank you for choosing Rajsi!',
    billPrefix:   'RJ',
    // UI accent — used for navbar background, active-company badge, etc.
    accentColor:  '#7b5e2a',   // warm gold / brown
    accentLight:  '#fdf6ec',   // light warm background
  },
  mdkj: {
    key:          'mdkj',
    label:        'MDKJ Jewellers',
    storeName:    'MDKJ Jewellers',
    address:      '<fill in>',
    phone:        '<fill in>',
    email:        '<fill in>',
    gstin:        '<fill in>',
    thankYou:     'Thank you for choosing MDKJ Jewellers!',
    billPrefix:   'MJ',
    accentColor:  '#1a3a5c',   // deep navy blue
    accentLight:  '#eef3f8',   // light cool background
  },
};

export const DEFAULT_COMPANY = 'rajsi';
```

### 3b. CompanyContext

**New file: `frontend/src/CompanyContext.jsx`**

```jsx
import React, { createContext, useContext, useState } from 'react';
import { COMPANIES, DEFAULT_COMPANY } from './constants/companies';

export const CompanyContext = createContext(null);

export function CompanyProvider({ children }) {
  const [companyKey, setCompanyKey] = useState(
    () => localStorage.getItem('activeCompany') || DEFAULT_COMPANY
  );

  const company = COMPANIES[companyKey] || COMPANIES[DEFAULT_COMPANY];

  const switchCompany = (key) => {
    if (!COMPANIES[key]) return;
    localStorage.setItem('activeCompany', key);
    setCompanyKey(key);
  };

  return (
    <CompanyContext.Provider value={{ company, companyKey, switchCompany, COMPANIES }}>
      {children}
    </CompanyContext.Provider>
  );
}

export const useCompany = () => useContext(CompanyContext);
```

Wrap `<App>` with `<CompanyProvider>` in `main.jsx` alongside the existing `<DarkModeProvider>`.

### 3c. Axios — send X-Company header on every request

**File: `frontend/src/api/index.jsx`**

```js
// Set a default header that updates whenever company changes
// (call this once when CompanyContext switches)

export function setActiveCompany(companyKey) {
  axios.defaults.headers.common['X-Company'] = companyKey;
}

// In CompanyContext.switchCompany, call setActiveCompany(key) after saving to localStorage.
// Also call setActiveCompany on first load (in CompanyProvider's useState initialiser).
```

Or use an Axios interceptor that always reads from localStorage:

```js
axios.interceptors.request.use((config) => {
  config.headers['X-Company'] = localStorage.getItem('activeCompany') || 'rajsi';
  return config;
});
```

The interceptor approach means you never forget to pass the header — it's automatic for
every single API call in the app.

### 3d. storeConfig.js

Replace all `import.meta.env.VITE_STORE_*` reads with a call to `useCompany()`:

```js
// Old (baked at build time, can't switch at runtime):
export const storeInfo = {
  storeName: import.meta.env.VITE_STORE_NAME,
  ...
};

// New — storeInfo comes from the active company in context:
// In any component that needs store info, just do:
const { company } = useCompany();
// company.storeName, company.address, company.gstin, etc.
```

`generateBillNumber()` and `getCurrentDate()` can stay in `storeConfig.js` but
`generateBillNumber` should read the prefix from the context, not from VITE env.

---

## 4. UI / UX Design Ideas

### 4a. NavBar company toggle

The simplest UI: a toggle/pill in the NavBar that shows the active company and lets you
click to switch.

```
[ RAJSI ▾ ]   Entry Dashboard   View Journal   ...
```

Options for the toggle style:

**Option 1 — Two-button pill (recommended):**
```
┌─────────────────────────────┐
│  [ RAJSI ]  [ MDKJ ]        │
└─────────────────────────────┘
Active one is filled, inactive is outlined.
```

**Option 2 — Dropdown:**
```
┌──────────────────────┐
│ Rajsi Art Jewels  ▾  │   ← click to open list
└──────────────────────┘
```

**Option 3 — Toggle switch with labels:**
```
RAJSI  ◀●▶  MDKJ
```
Only works well for exactly two companies.

### 4b. Company accent color on the navbar

When active company is Rajsi → navbar background uses `accentColor: #7b5e2a` (gold brown).
When MDKJ → navbar uses `accentColor: #1a3a5c` (navy blue).

This gives an immediate visual signal — the operator knows at a glance which company they're
working on without reading any text. The color difference is unmistakable.

Implement by setting CSS custom property `--company-accent` on `:root` whenever
`companyKey` changes.

### 4c. Page title and browser tab

```js
// In CompanyContext or App.jsx
useEffect(() => {
  document.title = `${company.label} — Invoicing`;
}, [company]);
```

So browser tabs show `Rajsi Art Jewels — Invoicing` vs `MDKJ Jewellers — Invoicing`.
Very useful when you have both open for comparison.

### 4d. Company badge on every bill printout

The printed bill already shows store name, address, GSTIN from `storeInfo`. After this
change, those all come from the active company config, so bills are automatically correct.

No extra changes needed — but verify that `BillHeader.jsx` reads from `useCompany()`
rather than the old static import.

### 4e. Confirm-on-switch dialog

If the user has an unsaved bill open (draft state, `!hasBeenSubmitted`), show a confirmation
before switching:

```
"You have an unsaved bill open for Rajsi.
Switch to MDKJ anyway? The bill will be lost."
[ Cancel ]   [ Switch ]
```

This prevents accidentally submitting a Rajsi bill to the MDKJ database.

### 4f. Data never cross-contaminates

Because the `X-Company` header is sent with every API call and the backend routes to
the right connection pool, there is zero risk of writing Rajsi data to MDKJ's database.
The only risk is UI confusion — the accent color and confirm-on-switch dialog address this.

---

## 5. What Stays the Same

| Thing | Change? | Why |
|---|---|---|
| PostgreSQL container (`gold_pg`) | No | Both DBs already live inside it |
| `gold_db_rajsi` / `gold_db_mdkj` databases | No | Same schema, same data, untouched |
| `db_restructure.sql` schema | No | Identical schema for both companies |
| All stored procedures | No | Company is handled at connection level |
| All frontend pages (Bill, Accounts, etc.) | Minimal | Only storeInfo reads change |
| Docker Compose | Minor | Add `DATABASE_URL_RAJSI` + `DATABASE_URL_MDKJ` env vars |
| `switch.sh` | Can be deleted | No longer needed |
| `.env.rajsi` / `.env.mdkj` | Kept as reference | But only used by Docker/backend, not Vite |

---

## 6. Migration Plan (step by step)

```
Step 1: Backend — dual connection pool
  - Add DATABASE_URL_RAJSI + DATABASE_URL_MDKJ to .env
  - Rewrite db.py to build COMPANY_ENGINES dict
  - Add before_request middleware to read X-Company header → g.company
  - Update all get_db_connection() call sites to pass g.company
  - Test: curl -H "X-Company: rajsi" /api/queries/customer_details/all
           curl -H "X-Company: mdkj"  /api/queries/customer_details/all
    → Should return different datasets

Step 2: Frontend — companies.js + CompanyContext
  - Create constants/companies.js with both company configs
  - Create CompanyContext.jsx
  - Wrap App in CompanyProvider in main.jsx
  - Add axios interceptor to include X-Company header on all requests

Step 3: Frontend — wire up storeInfo + bill prefix
  - Update storeConfig.js: generateBillNumber() reads prefix from context
  - Update BillHeader.jsx (and any other component reading storeInfo)
    to call useCompany() instead of the static import

Step 4: Frontend — NavBar toggle
  - Add company pill/toggle to NavBar
  - Apply company accentColor to navbar via CSS custom property
  - Add document.title update in CompanyContext

Step 5: Guardrails
  - Add confirm-on-switch if !hasBeenSubmitted
  - (Optional) Add CORS origin check so only localhost can call the API

Step 6: Cleanup
  - Remove VITE_STORE_* reads from storeConfig.js (they no longer do anything useful
    since VITE bakes them at start time and can't change per company at runtime)
  - Remove or archive switch.sh (keep .env.rajsi / .env.mdkj for Docker DB vars)
```

---

## 7. Complexity vs Benefit Summary

| Approach | Backend work | Frontend work | UX |
|---|---|---|---|
| Current: switch.sh + restart | None (done) | None (done) | Poor — terminal + restart every time |
| Two browser tabs on different ports | High (run 2 stacks) | None | OK — two tabs, no toggle |
| **Header-based toggle (recommended)** | Medium — dual pool + middleware | Medium — context + interceptor | Excellent — one click, instant |
| PostgreSQL schemas | High — migration + search_path | Medium | Same as header-based |

**The header-based approach is the right call.** The backend change is the only nontrivial
piece. The frontend is mostly additive (new context + interceptor). The result is a single
running app that switches companies in under a second, with a clear color signal so the
operator always knows which company they're in.

---

## 8. Open Questions Before Implementing

1. **MDKJ details** — fill in `address`, `phone`, `email`, `gstin` in `companies.js`
   before wiring up the context.

2. **MDKJ database** — does `gold_db_mdkj` have the new schema (`db_restructure.sql`)
   applied, or is it still on the old schema? Both must be on the same schema version
   before the toggle can work correctly.

3. **Accent colors** — the Rajsi gold (`#7b5e2a`) and MDKJ navy (`#1a3a5c`) are
   suggestions. Confirm or replace before implementing.

4. **Bill prefix for MDKJ** — currently `MJ` in `.env.mdkj`. Confirm this is correct.

5. **Session handling** — if the operator closes the browser and re-opens,
   `localStorage.getItem('activeCompany')` restores the last company. Is that the
   desired behaviour, or should it default to one company on every fresh load?
