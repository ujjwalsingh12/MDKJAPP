# `components/` — Shared Components

Reusable UI components used across pages.

---

## Navigation

### `NavBar.jsx`
Top navigation bar rendered on every page (via `routes.jsx`). Contains links to all main routes:
Entry Dashboard, Journal, Bills, Stock, Create Bill, Accounts, New Customer, Summary, Custom View.

Also has:
- **Dark mode toggle** (🌙/☀️ button)
- **Keyboard shortcuts**: `Ctrl+Shift+1` through `Ctrl+Shift+9` for quick navigation (Mac: `Cmd+Shift`)
- Active route highlighting
- Responsive collapse menu for mobile

---

## Bill Creation System

`CreateBill.jsx` is the main bill creation UI, split into sub-components and custom hooks.

### `CreateBill.jsx`
**Orchestrator component for bill creation.** Assembles the bill creation screen from 4 custom hooks and 4 child components.

**How it works:**
1. `useCustomers` — fetches customer list, provides search/filter
2. `useBillState` — manages all bill state: header info, line items, tax rates, hallmarking, selection
3. `useBillCalculations(items, taxRates, hallmarking)` — computes totals reactively
4. `useBillSubmit(billHeader, items, taxRates, customers, calculations)` — handles submit to `POST /bill/submit`

**Customer flow:**
- Typeahead search populates `billHeader` fields on selection (sets `customerCustId` from existing record)
- "+ Create as new customer" button (below the form) immediately POSTs to `customer_details` and stores the returned `cust_id` in `billHeader.customerCustId`
- Submit is blocked until a customer is linked (either selected from dropdown or newly created)

**Print:** Opens a new browser window with the bill preview HTML and calls `window.print()`.

---

### `components/` (sub-components of CreateBill)

Located at `components/components/`:

#### `CustomerForm.jsx`
Customer info fields with live search dropdown. Shows matching customers from the loaded list. Also has a standalone "+ Create as new customer" button (below all form fields, full-width) that is visible whenever a name is typed but no customer is linked yet. Shows status badges on the label: `✓ Created`, `✓ Selected`, or `✗ No customer linked`.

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
Pure computation hook. Given items, tax rates, and hallmarking, returns: item subtotals, tax amounts, hallmarking total, round-off, grand total, grand total in words. Recalculates on any dependency change.

#### `useBillSubmit.js`
Handles bill submission. **Blocks submit** with an alert if `billHeader.customerCustId` is not set (customer must be created or selected before submitting). Sends all items to `POST /bill/submit` via `submitBill()` from `api/index.jsx`. Does NOT create customers — that is done in `CreateBill.jsx:handleCreateNewCustomer`.

---

## Data Table System

Two versions exist. **ViewTables (v1) is used by most pages. ViewTables2 is used only by Journal.jsx.** Eventual goal is to migrate everything to ViewTables2.

### `ViewTables/ViewTables.jsx` — Used by: Accounts, Bill, Stock, EntryDashboard, Summary
Full-featured data table with:
- Fetch from any table via `tableName` prop
- Pagination and sorting
- Inline row editing (click to edit, save/cancel)
- Delete with optional remark text
- Smart search and filters panel
- Print support

**Sub-components:** `DataTable.jsx`, `DataRow.jsx`, `SmartSearchBar.jsx`, `FiltersPanel.jsx`

**Hooks:** `useTableData.jsx`, `useRowEditing.jsx`, `useCustomers.jsx`, `useTablePrint.jsx`

### `ViewTables2/ViewTables2.jsx` — Used by: Journal.jsx only
Newer implementation with the same feature set. Same sub-component and hook structure as v1.

**Migration note:** All pages should eventually move to ViewTables2. EntryDashboard, Accounts, Bill, Stock, Summary are still on v1.

---

## Other Components

### `Summary.jsx`
Bill summary page at `/view/summary`. Replaces the dropped `bill_credit_summary` table with on-demand computation from the `bill` table (per DB_CHANGES_REFERENCE.md).

**Sections:**
1. **Overall Metrics** — total bills, grand total (with tax), taxable amount, total weight sold
2. **Purity-wise Bill Summary** — per-purity cards showing weight sold, taxable amount, bill count (this is the `bill_credit_summary` replacement: `GROUP BY purity` from bill rows)
3. **bill (all line items)** — `ViewTables` wrapping the `bill` table with full date filter, search, sort, edit support

### `CreateCustomer.jsx`
Form for creating a new customer (GSTIN required, name required, address/phone/email optional). Calls `createCustomer()` from the API layer on submit.

### `BillHeaderForm.jsx`
Standalone bill header form component. Part of the older bill creation flow, may be superseded by the `CustomerForm` + `BillInfo` split inside `CreateBill`.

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
