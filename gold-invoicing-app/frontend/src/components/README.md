# `components/` — Shared Components

Reusable UI components used across pages.

---

## Navigation

### `NavBar.jsx`
Top navigation bar rendered on every page (via `routes.jsx`). Contains links to all main routes:
Entry Dashboard, Journal, Bills, Stock, Create Bill, Accounts, New Customer, Summary.

Also has:
- **Dark mode toggle** (🌙/☀️ button)
- **Keyboard shortcuts**: `Ctrl+Shift+1` through `Ctrl+Shift+8` for quick navigation (Mac: `Cmd+Shift`)
- Active route highlighting
- Responsive collapse menu for mobile

### `Sidebar.jsx`
Side navigation component (likely legacy/unused — all navigation is through NavBar). Lists: Dashboard, Sales, Purchase, Stock, Bills, Receipt, CreateBill.

---

## Bill Creation System

`CreateBill.jsx` is the main bill creation UI, split into many sub-components and custom hooks.

### `CreateBill.jsx`
**Orchestrator component for bill creation.** Assembles the bill creation screen from:
- 4 custom hooks for state + logic
- 4 child components for UI

**How it works:**
1. `useCustomers` — fetches customer list, provides search/filter
2. `useBillState` — manages all bill state: header info, line items, tax rates, hallmarking, selection
3. `useBillCalculations(items, taxRates, hallmarking)` — computes totals reactively
4. `useBillSubmit(billHeader, items, taxRates, customers)` — handles submit to API

**Customer search:** Typeahead search that populates `billHeader` fields on selection.

**Print:** Opens a new browser window with the bill preview HTML and calls `window.print()`.

---

### `components/` (sub-components of CreateBill)

Located at `components/components/`:

#### `CustomerForm.jsx`
Customer info fields with live search dropdown. Shows matching customers from the loaded list.

#### `BillPreview.jsx`
**The printable bill layout.** Receives ref for print extraction. Contains `BillHeader`, `BillInfo`, `ItemsTable`, `HallmarkingRow`, `BillTotals`, `BillFooter`.

#### `BillHeader.jsx`
Top section of bill: shop name, address, logo area.

#### `BillInfo.jsx`
Bill meta: bill number, date, customer name/GSTIN.

#### `ItemsTable.jsx`
Table of bill line items. Each row is an `ItemRow`.

#### `ItemRow.jsx`
Single editable line item row. Allows inline editing of item description, weight, rate, making charge etc.

#### `HallmarkingRow.jsx`
Optional row for BIS hallmarking charges (flat fee per piece, government requirement).

#### `BillTotals.jsx`
Computed totals: subtotal, CGST, SGST, IGST, grand total.

#### `BillFooter.jsx`
Bottom section: signatures, terms, etc.

#### `BillControls.jsx`
Panel with tax rate inputs (CGST %, SGST %, IGST %) + hallmarking toggle + Submit and Print buttons.

#### `UsageInstructions.jsx`
User-facing help text explaining how to use the bill creation form.

---

### Hooks (for CreateBill)

Located at `components/hooks/`:

#### `useCustomers.jsx`
Fetches all customers from `customer_details` table. Provides `customers`, `filteredCustomers` (filtered by search term), `customerSearchTerm`, `setCustomerSearchTerm`. Also used by `EntryDashboard` and `Accounts`.

#### `useBillState.jsx`
Manages all bill form state: bill header fields, items array, tax rates (cgst/sgst/igst %), hallmarking (on/off + amount), selected row index, customer dropdown visibility.

#### `useBillCalculations.jsx`
Pure computation hook. Given items, tax rates, and hallmarking, returns: item subtotals, tax amounts, hallmarking total, grand total. Recalculates on any dependency change.

#### `useBillSubmit.jsx`
Handles bill submission. Transforms bill state into the payload format expected by `/journal/entries` (batch endpoint). Submits and handles success/error.

---

### `constants/storeConfig.js` (inside CreateBill)

Stores static shop info (name, address, phone, GSTIN) used in the bill header. Edit this file to change shop details on printed bills.

---

## Data Table System

Two versions exist — **ViewTables2 is the current version**. ViewTables (v1) is still used in `EntryDashboard` (not yet migrated).

### `ViewTables2/ViewTables2.jsx` — Current
Full-featured data table with:
- Fetch from any table via `tableName` prop
- Pagination
- Sorting by column header click
- Inline row editing (click a row to edit, save/cancel)
- Delete with optional remark text
- `SmartSearchBar` for live filtering
- `FiltersPanel` for advanced filters
- Print support

**Sub-components:** `DataTable.jsx`, `DataRow.jsx`, `SmartSearchBar.jsx`, `FiltersPanel.jsx`

**Hooks:**
- `useTableData.jsx` — fetches and paginates data, handles refetch
- `useRowEditing.jsx` — manages which row is in edit mode, tracks changes
- `useCustomers.jsx` — loads customers for GSTIN lookup/display
- `useTablePrint.jsx` — formats and triggers print

### `ViewTables/ViewTables.jsx` — Old Version (Still used in EntryDashboard)
Similar structure to ViewTables2 but older implementation. Has the same sub-component layout. **Should be migrated to ViewTables2** eventually.

---

## Other Components

### `DataTable.jsx`
Generic data table component (top-level, not inside ViewTables). May be an earlier standalone version.

### `Summary.jsx`
**Financial totals dashboard.** Shows aggregate metrics: total credits, debits, net balance, broken down by entry type and channel (bank/non-bank).

### `CreateCustomer.jsx`
Form for creating a new customer (name, phone, address, GSTIN). Calls `createCustomer()` from the API layer on submit.

### `Dashboardx.jsx`
Experimental/alternate dashboard component. Not in active routes.

### `Header.jsx`
Generic page header component.

### `styles.jsx`
Shared inline style definitions.

### `finance/FinCard.jsx`
Card component for displaying a financial metric with label + value. Used in Summary and similar dashboards.

### `finance/FinMetric.jsx`
Single metric display: label + formatted value. Used inside FinCard.

---

## Constants & Utilities

### `constants/storeConfig.js`
Static shop information used in printed bills. **Edit this file to change what appears on printed bills.**

Contains:
- `storeInfo`: Shop name ("Rajsi Art Jewels"), address, phone, email, GSTIN
- Default tax rates: CGST 1.5%, SGST 1.5%, IGST 0%
- Hallmarking: ₹45 per piece, hallmarking CGST/SGST 9%
- Default bill item template (HSN code, purity, weight, rate)
- `generateBillNumber()` — generates a unique bill number
- `getCurrentDate()` — returns today's date formatted

### `utils/calculations.js`
Bill calculation and number formatting utilities:
- `convertToWords(num)` — converts number to Indian word format (Crores, Lakhs, Thousands, Hundreds). Used for "Amount in Words" on printed bills.
- `formatCurrency(amount, decimals)` — formats with Indian locale
- `calculateAmount(weight, rate)` — simple `weight × rate`
