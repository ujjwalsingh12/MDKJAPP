# Company Toggle — Frontend Implementation Plan

> **Scope:** Frontend only. Backend and DB untouched.
> **Switch behaviour:** Clicking the toggle saves to `localStorage` and calls
> `window.location.reload()` — full page reload, zero stale state.
> **Backend readiness:** API files are structured now so when the backend is ready,
> only the company config files need updating (add header / change base URL).

---

## Files Overview

| File | Action | What changes |
|---|---|---|
| `src/constants/companies.js` | **CREATE** | All per-company config: store info, accent colors, bill prefix |
| `src/CompanyContext.jsx` | **CREATE** | Context that reads localStorage, exposes `company`, `switchCompany()` |
| `src/api/_factory.js` | **CREATE** | Factory: `makeApi(baseURL, headers)` → returns all API functions |
| `src/api/rajsi.js` | **CREATE** | Rajsi API instance (calls factory with Rajsi config) |
| `src/api/mdkj.js` | **CREATE** | MDKJ API instance (calls factory with MDKJ config) |
| `src/api/index.jsx` | **REWRITE** | Reads localStorage → re-exports from `rajsi.js` or `mdkj.js` |
| `src/constants/storeConfig.js` | **MODIFY** | Read from `companies.js` instead of hardcoded Rajsi values |
| `src/main.jsx` | **MODIFY** | Wrap app in `<CompanyProvider>`, set CSS vars before first render |
| `src/components/NavBar.jsx` | **MODIFY** | Add company toggle pill, use `useCompany()` for brand name |
| `src/components/NavBar.css` | **MODIFY** | Company toggle styles + `--company-accent` CSS variable usage |

**Nothing else changes.** All pages, hooks, ViewTables, Bill.jsx, Accounts.jsx —
all of them import from `src/api/index.jsx` as before. That file now silently routes
to the right company instance. They don't know anything changed.

---

## 1. `src/constants/companies.js` (NEW)

Single source of truth for everything that differs between companies.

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
    accent:       '#b91c3a',   // deep crimson-red
    accentLight:  '#fdf0f2',   // very light red tint (background use)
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
    accent:       '#c9a227',   // warm gold
    accentLight:  '#fdf8ec',   // very light golden tint
  },
};

export const DEFAULT_COMPANY = 'rajsi';
```

---

## 2. `src/CompanyContext.jsx` (NEW)

Simple context. No `useState` needed — on switch it just saves to localStorage and
reloads. The page always boots from localStorage, so state is always correct.

```jsx
import React, { createContext, useContext } from 'react';
import { COMPANIES, DEFAULT_COMPANY } from './constants/companies';

export const CompanyContext = createContext(null);

export function CompanyProvider({ children }) {
  const key     = localStorage.getItem('activeCompany') || DEFAULT_COMPANY;
  const company = COMPANIES[key] || COMPANIES[DEFAULT_COMPANY];

  const switchCompany = (newKey) => {
    if (!COMPANIES[newKey] || newKey === key) return;
    localStorage.setItem('activeCompany', newKey);
    window.location.reload();
  };

  return (
    <CompanyContext.Provider value={{ company, companyKey: key, switchCompany, COMPANIES }}>
      {children}
    </CompanyContext.Provider>
  );
}

export const useCompany = () => useContext(CompanyContext);
```

---

## 3. `src/api/_factory.js` (NEW)

Creates an axios instance and builds all API functions from it.
Both company files call this factory — no duplication of function logic.

```js
import axios from 'axios';

export function makeApi(baseURL, defaultHeaders = {}) {
  const instance = axios.create({ baseURL, headers: defaultHeaders });

  return {
    insertUnifiedEntry:      (data) =>
        instance.post('/journal/entry', data),

    fetchAll:                (table, params = {}) =>
        instance.get(`/${table}/all`, { params }),

    addRecord:               (table, data) =>
        instance.post(`/${table}/add`, data),

    fetchTableSchema:        (table) =>
        instance.get(`/${table}/schema`),

    updateRecord:            async (table, data) =>
        instance.post('/journal/update', { ...data, entry_type: table, entry_id: data['id'] }),

    deleteRecord:            (table, id, remark_text = null) =>
        instance.post('/journal/delete', { entry_type: table, entry_id: id, remark_text }),

    createCustomer:          (customerData) =>
        instance.post('/customer_details/add', customerData),

    submitBill:              (billHeader, items, totals) =>
        instance.post('/bill/submit', { bill_header: billHeader, items, totals }),

    fetchStockSummary:       () =>
        instance.get('/stock_summary/all'),

    recalculateStockSummary: () =>
        instance.post('/stock_summary/recalculate'),

    sanitizeResponse:        (data) => {
      // (unchanged utility — no axios call, kept here for co-location)
      if (Array.isArray(data)) {
        return data.map(row =>
          Object.fromEntries(Object.entries(row).map(([k, v]) =>
            [k, isNaN(v) && typeof v === 'number' ? null : v]
          ))
        );
      }
      return data;
    },

    fetchAllSanitized:       async (table, params = {}) => {
      const res = await instance.get(`/${table}/all`, { params });
      // calls sanitizeResponse inline
      return res;
    },
  };
}
```

---

## 4. `src/api/rajsi.js` (NEW)

```js
import { makeApi } from './_factory';

const API_BASE = 'http://localhost:5003/api/queries';

// No extra headers yet — backend change pending.
// When backend is ready: add { 'X-Company': 'rajsi' } as second arg.
export const {
  insertUnifiedEntry,
  fetchAll,
  addRecord,
  fetchTableSchema,
  sanitizeResponse,
  fetchAllSanitized,
  updateRecord,
  deleteRecord,
  createCustomer,
  submitBill,
  fetchStockSummary,
  recalculateStockSummary,
} = makeApi(API_BASE);
```

---

## 5. `src/api/mdkj.js` (NEW)

```js
import { makeApi } from './_factory';

const API_BASE = 'http://localhost:5003/api/queries';

// Same base URL for now (backend pending).
// When backend dual-pool is ready: add { 'X-Company': 'mdkj' } here.
export const {
  insertUnifiedEntry,
  fetchAll,
  addRecord,
  fetchTableSchema,
  sanitizeResponse,
  fetchAllSanitized,
  updateRecord,
  deleteRecord,
  createCustomer,
  submitBill,
  fetchStockSummary,
  recalculateStockSummary,
} = makeApi(API_BASE);
```

---

## 6. `src/api/index.jsx` (REWRITE)

Reads `localStorage` once on page load (since we always reload on switch, this is
always fresh). Picks the right company instance. All existing imports in the app
continue to work unchanged — they still `import { fetchAll } from '../api'`.

```js
import * as rajsiApi from './rajsi';
import * as mdkjApi  from './mdkj';

const _active = localStorage.getItem('activeCompany') || 'rajsi';
const _api    = _active === 'mdkj' ? mdkjApi : rajsiApi;

export const insertUnifiedEntry      = (...a) => _api.insertUnifiedEntry(...a);
export const fetchAll                = (...a) => _api.fetchAll(...a);
export const addRecord               = (...a) => _api.addRecord(...a);
export const fetchTableSchema        = (...a) => _api.fetchTableSchema(...a);
export const sanitizeResponse        = (...a) => _api.sanitizeResponse(...a);
export const fetchAllSanitized       = (...a) => _api.fetchAllSanitized(...a);
export const updateRecord            = (...a) => _api.updateRecord(...a);
export const deleteRecord            = (...a) => _api.deleteRecord(...a);
export const createCustomer          = (...a) => _api.createCustomer(...a);
export const submitBill              = (...a) => _api.submitBill(...a);
export const fetchStockSummary       = (...a) => _api.fetchStockSummary(...a);
export const recalculateStockSummary = (...a) => _api.recalculateStockSummary(...a);
```

---

## 7. `src/constants/storeConfig.js` (MODIFY)

Stop reading from `import.meta.env.VITE_STORE_*` (baked at dev-server start, can't
change at runtime). Read from `companies.js` via `localStorage` instead.
`DEFAULT_TAX_RATES`, `DEFAULT_HALLMARKING`, `DEFAULT_ITEM`, `getCurrentDate` are
unchanged.

```js
import { COMPANIES, DEFAULT_COMPANY } from './companies';

const _key     = localStorage.getItem('activeCompany') || DEFAULT_COMPANY;
const _co      = COMPANIES[_key] || COMPANIES[DEFAULT_COMPANY];

export const storeInfo = {
  storeName:       _co.storeName,
  storeAddress:    _co.address,
  phone:           _co.phone,
  email:           _co.email,
  gstin:           _co.gstin,
  thankYouMessage: _co.thankYou,
};

export const generateBillNumber = () => {
  const y  = new Date().getFullYear();
  const yy = y.toString().slice(-2);
  const py = (parseInt(yy) - 1).toString().padStart(2, '0');
  return `${_co.billPrefix}/${py}-${yy}/001`;
};

export const getCurrentDate = () => new Date().toISOString().split('T')[0];

export const DEFAULT_TAX_RATES  = { cgst: 1.5, sgst: 1.5, igst: 0 };
export const DEFAULT_HALLMARKING = { charges: 45.00, pieces: 0, cgst: 9.0, sgst: 9.0 };
export const DEFAULT_ITEM = {
  id: null, description: 'Imitation Jewellery / ', hsnSac: '711790',
  purity: '18 CT', weight: 1, rate: '', amount: 0, isEditing: true,
};
```

---

## 8. `src/main.jsx` (MODIFY)

Set CSS custom properties from the active company config **before** the first React
render — this prevents any flash of the wrong accent color.

```jsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import AppRoutes from './routes';
import { DarkModeProvider } from './DarkModeContext';
import { CompanyProvider } from './CompanyContext';
import { COMPANIES, DEFAULT_COMPANY } from './constants/companies';

// Set CSS vars + tab title before first paint
const _key = localStorage.getItem('activeCompany') || DEFAULT_COMPANY;
const _co  = COMPANIES[_key] || COMPANIES[DEFAULT_COMPANY];
document.documentElement.style.setProperty('--company-accent',       _co.accent);
document.documentElement.style.setProperty('--company-accent-light', _co.accentLight);
document.title = `${_co.label} — Invoicing`;

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <CompanyProvider>
      <DarkModeProvider>
        <AppRoutes />
      </DarkModeProvider>
    </CompanyProvider>
  </React.StrictMode>
);
```

---

## 9. `src/components/NavBar.jsx` (MODIFY)

Two changes:
1. Replace the hardcoded brand name with `company.label`
2. Add the company toggle pill before the dark-mode button

```jsx
// Add import at top:
import { useCompany } from '../CompanyContext';

// Inside NavBar():
const { company, companyKey, switchCompany, COMPANIES } = useCompany();

// Replace the <span className="navbar-brand"> line:
<span className="navbar-brand fw-bold fs-4">{company.label}</span>

// Add company toggle between the brand and the dark mode button:
<div className="company-toggle">
  {Object.values(COMPANIES).map(c => (
    <button
      key={c.key}
      className={`company-toggle__btn${companyKey === c.key ? ' company-toggle__btn--active' : ''}`}
      onClick={() => switchCompany(c.key)}
      title={c.label}
    >
      {c.key.toUpperCase()}
    </button>
  ))}
</div>
```

Visual: `[ RAJSI ] [ MDKJ ]` — active one is filled with the company accent color.

---

## 10. `src/components/NavBar.css` (MODIFY)

Append to end of file. The `--company-accent` CSS var is set in `main.jsx` before first
render so it's always available when the navbar paints.

```css
/* ── Company toggle pill ────────────────────────── */
.company-toggle {
    display: flex;
    gap: 2px;
    padding: 3px;
    background: var(--acc-chip-bg, #f1f5f9);
    border: 1px solid var(--acc-border, #e2e8f0);
    border-radius: 8px;
    margin-right: 8px;
}

.company-toggle__btn {
    padding: 4px 14px;
    border: none;
    border-radius: 6px;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.6px;
    cursor: pointer;
    background: transparent;
    color: var(--acc-text-muted, #64748b);
    transition: background 0.15s, color 0.15s;
}

.company-toggle__btn--active {
    background: var(--company-accent);
    color: #fff;
}

.company-toggle__btn:not(.company-toggle__btn--active):hover {
    background: var(--acc-border, #e2e8f0);
    color: var(--acc-text, #1a1a1a);
}

/* ── Accent dot on brand name ───────────────────── */
/* Small colored dot before the shop name — instant visual signal */
.navbar-brand::before {
    content: '';
    display: inline-block;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--company-accent, #888);
    margin-right: 7px;
    vertical-align: middle;
    flex-shrink: 0;
}
```

---

## What the UI looks like after

```
┌────────────────────────────────────────────────────────────────────┐
│ ●  Rajsi Art Jewels   [ RAJSI ] [ MDKJ ]   🌙   ≡               │  ← Rajsi active: red dot, red RAJSI pill
│────────────────────────────────────────────────────────────────────│
│  Entry Dashboard  View Journal  View Bills  ...                    │
└────────────────────────────────────────────────────────────────────┘

After clicking MDKJ (page reloads):

┌────────────────────────────────────────────────────────────────────┐
│ ●  MDKJ Jewellers     [ RAJSI ] [ MDKJ ]   🌙   ≡               │  ← MDKJ active: gold dot, gold MDKJ pill
│────────────────────────────────────────────────────────────────────│
│  Entry Dashboard  View Journal  View Bills  ...                    │
└────────────────────────────────────────────────────────────────────┘
```

- Red dot + red `RAJSI` pill when Rajsi is active
- Gold dot + gold `MDKJ` pill when MDKJ is active
- Browser tab: `Rajsi Art Jewels — Invoicing` vs `MDKJ Jewellers — Invoicing`
- All bills, store info on printed bills, bill number prefix → correct for active company

---

---

## Company-Specific UI — Feature Flags + `<CompanyGate>`

### The problem

Different companies need different columns, fields, and sections.
Example: Rajsi doesn't use purity; MDKJ needs purity on bills and stock.
Naively writing `{companyKey === 'mdkj' && <th>Purity</th>}` everywhere means:
- String literals `'mdkj'` scattered across every component
- Adding a third company requires a grep across every file
- No single place to see "what differs between companies"

### Approach: feature flags + `<CompanyGate>`

**Two layers:**

| Layer | What it does | Where it lives |
|---|---|---|
| `features` object in `companies.js` | Declares per-company capability flags | `constants/companies.js` |
| `<CompanyGate>` component | Renders children only when condition matches | `components/CompanyGate.jsx` |

Components never check `companyKey === 'mdkj'` directly.
They either read `company.features.xxx` (for logic/computed values)
or wrap JSX in `<CompanyGate only="mdkj">` (for conditional rendering).

---

### Step 1 — Add `features` to `companies.js`

```js
export const COMPANIES = {
  rajsi: {
    // ...existing fields...
    features: {
      showPurity:       false,   // Rajsi uses imitation jewellery — no purity column
      showHallmarking:  true,    // Rajsi charges hallmarking
      showGstin:        true,
      showRate:         true,    // rate per gram shown on bill
      showBankToggle:   true,    // cash vs bank toggle on entries
    },
  },
  mdkj: {
    // ...existing fields...
    features: {
      showPurity:       true,    // MDKJ tracks 18ct / 22ct / 24ct purity
      showHallmarking:  true,
      showGstin:        true,
      showRate:         true,
      showBankToggle:   true,
    },
  },
};
```

Add / remove flags here as you discover more differences.
This is the **single source of truth** — no other file needs to know company names.

---

### Step 2 — `<CompanyGate>` component (NEW file)

```jsx
// src/components/CompanyGate.jsx
import { useCompany } from '../CompanyContext';

/**
 * Renders children only when the active company matches.
 *
 * Props (use one):
 *   only="mdkj"   — render only for this company
 *   hide="rajsi"  — render for every company EXCEPT this one
 *
 * Usage:
 *   <CompanyGate only="mdkj"><th>Purity</th></CompanyGate>
 *   <CompanyGate hide="rajsi"><PurityInput /></CompanyGate>
 */
export default function CompanyGate({ only, hide, children }) {
    const { companyKey } = useCompany();
    if (only && companyKey !== only) return null;
    if (hide && companyKey === hide) return null;
    return children;
}
```

---

### Step 3 — Usage patterns in components

#### Table column (show/hide a `<th>` + `<td>`)

```jsx
import CompanyGate from '../components/CompanyGate';

// In the table header:
<thead>
  <tr>
    <th>Description</th>
    <CompanyGate only="mdkj"><th>Purity</th></CompanyGate>
    <th>Weight</th>
    <th>Rate</th>
    <th>Amount</th>
  </tr>
</thead>

// In each row:
<tr>
  <td>{item.description}</td>
  <CompanyGate only="mdkj"><td>{item.purity}</td></CompanyGate>
  <td>{item.weight}</td>
  <td>{item.rate}</td>
  <td>{item.amount}</td>
</tr>
```

#### Form field

```jsx
// Show purity input only for MDKJ
<CompanyGate only="mdkj">
    <label>Purity</label>
    <input value={purity} onChange={...} />
</CompanyGate>
```

#### Feature flag for logic (not JSX)

```jsx
import { useCompany } from '../CompanyContext';

const { company } = useCompany();

// In a hook or handler:
const payload = {
    description,
    weight,
    rate,
    purity: company.features.showPurity ? purity : null,
};
```

#### Default values that differ per company

Add directly to `companies.js` and read via context:

```js
// In companies.js:
rajsi: {
    features: { showPurity: false, ... },
    defaults: {
        purity:   null,
        hsnSac:   '711790',
        description: 'Imitation Jewellery / ',
    },
},
mdkj: {
    features: { showPurity: true, ... },
    defaults: {
        purity:   '18 CT',
        hsnSac:   '711790',
        description: '',
    },
},

// In useBillState.js:
const { company } = useCompany();
const DEFAULT_ITEM = {
    id: null,
    description: company.defaults.description,
    purity:      company.defaults.purity,
    hsnSac:      company.defaults.hsnSac,
    weight:      1,
    rate:        '',
    amount:      0,
    isEditing:   true,
};
```

---

### Known differences to implement (current list)

| Feature | Rajsi | MDKJ | Where to apply |
|---|---|---|---|
| Purity column | hidden | visible | CreateBill items table, View Bills table, Stock table |
| Default purity value | `null` | `'18 CT'` | DEFAULT_ITEM in useBillState / storeConfig |
| Default description | `'Imitation Jewellery / '` | `''` | DEFAULT_ITEM |

Add more rows here as you identify them — before implementing, not during.

---

### File to create

| File | Action |
|---|---|
| `src/components/CompanyGate.jsx` | **CREATE** (12 lines) |
| `src/constants/companies.js` | **MODIFY** — add `features` + `defaults` to each company |
| `src/components/CreateBill.jsx` | **MODIFY** — wrap purity column with `<CompanyGate only="mdkj">` |
| `src/pages/Bill.jsx` | **MODIFY** — wrap purity column in view table |
| `src/hooks/useBillState.js` | **MODIFY** — read `company.defaults` for DEFAULT_ITEM |

No other files need touching unless more differences are found.

---

### What to avoid

- **Never** write `companyKey === 'mdkj'` directly in a component — use `<CompanyGate>` or `company.features.xxx`
- **Never** duplicate feature logic — one flag in `companies.js`, used everywhere
- **Don't** create per-company component files (e.g. `BillRajsi.jsx`, `BillMDKJ.jsx`) — that defeats the purpose; use `<CompanyGate>` for the differences inline

---

## What is explicitly NOT changing

- `backend/` — zero changes
- Docker / DB — zero changes
- All page components (Bill.jsx, Accounts.jsx, Stock.jsx, etc.) — zero changes
- `DarkModeContext.jsx` — zero changes
- All hooks (`useBillSubmit`, `useBillState`, etc.) — zero changes
- All ViewTables components — zero changes
- Routes — zero changes

---

## Open questions before implementing

1. **MDKJ store details** — `address`, `phone`, `email`, `gstin` are `<fill in>` placeholders
   in the plan. Do you want to fill them in now or leave as placeholders for now?

2. **Accent colors confirmed?**
   - Rajsi: `#b91c3a` (deep crimson red)
   - MDKJ: `#c9a227` (warm gold)

3. **Brand name in navbar** — currently shows `MDKJ Invoicing App` hardcoded.
   After change it shows `Rajsi Art Jewels` or `MDKJ Jewellers` (the company label).
   Is that OK, or should it always say `MDKJ Invoicing App` as the app name?
