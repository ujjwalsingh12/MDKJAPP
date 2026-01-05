# Codebase Map
- Project root: `/Users/ujjwalsingh/development/MDKJ/MDKJAPP/gold-invoicing-app/frontend`
- Generated: `2026-01-05T12:17:58.023154`

---
## Quick Index
- `src/routes.jsx` should describe app navigation and route-to-page mapping.
- `src/pages/*` should contain screen-level components.
- `src/components/*` should contain reusable UI components.
- `src/api/*` should contain API wiring.

---
## Files (JS/TS)
### `eslint.config.js`
- **External imports:**
  - `@eslint/js`
  - `globals`
  - `eslint-plugin-react-hooks`
  - `eslint-plugin-react-refresh`

### `src/DarkModeContext.jsx`
- **Functions (detected):** `toggleDarkMode`
- **Used by (reverse deps):**
  - `src/components/NavBar.jsx`
  - `src/main.jsx`

### `src/api/index.jsx`
- **External imports:**
  - `axios`
- **Used by (reverse deps):**
  - `src/components/CreateBill.jsx`
  - `src/components/CreateCustomer.jsx`
  - `src/components/ViewTables/ViewTables.jsx`
  - `src/pages/Accounts.jsx`
  - `src/pages/Bill.jsx`
  - `src/pages/CreateCustomerPage.jsx`
  - `src/pages/EntryDashboard.jsx`
  - `src/pages/Stock.jsx`

### `src/components/BillHeaderForm.jsx`
- **Default export:** `BillHeaderForm`
- **Components (detected):** `BillHeaderForm`

### `src/components/BillPreview.jsx`
- **Default export:** `BillPreview`
- **Components (detected):** `BillPreview`
- **External imports:**
  - `react`
- **Local imports:**
  - `./ItemsTable.jsx` → `src/components/ItemsTable.jsx`
  - `./TaxSummary.jsx` → `src/components/TaxSummary.jsx`
  - `./common/utils.js` → `src/components/common/utils.js`
- **Depends on (resolved local):**
  - `src/components/ItemsTable.jsx`
  - `src/components/TaxSummary.jsx`
  - `src/components/common/utils.js`

### `src/components/CreateBill.jsx`
- **Default export:** `CreateBill`
- **Components (detected):** `CreateBill`
- **Functions (detected):** `convertHundreds`, `convertToWords`, `hallmarking_jax`, `handleAddRow`, `handleCustomerSearch`, `handleCustomerSelect`, `handleDeleteRow`, `handleEditClick`, `handleHeaderChange`, `handleItemChange`, `handleKeyDown`, `handlePrint`, `loadCustomers`
- **External imports:**
  - `react-router-dom`
- **Local imports:**
  - `../api` → `src/api/index.jsx`
  - `./CreateBill.css` → `src/components/CreateBill.css`
- **Depends on (resolved local):**
  - `src/api/index.jsx`
  - `src/components/CreateBill.css`
- **Used by (reverse deps):**
  - `src/routes.jsx`

### `src/components/CreateCustomer.jsx`
- **Default export:** `NewCustomerForm`
- **Components (detected):** `NewCustomerForm`
- **Functions (detected):** `handleChange`, `handleSubmit`, `validate`
- **Local imports:**
  - `../api/index` → `src/api/index.jsx`
  - `./CreateCustomer.css` → `src/components/CreateCustomer.css`
  - `../pages/EntryDashboard.css` → `src/pages/EntryDashboard.css`
- **Depends on (resolved local):**
  - `src/api/index.jsx`
  - `src/components/CreateCustomer.css`
  - `src/pages/EntryDashboard.css`
- **Used by (reverse deps):**
  - `src/pages/Accounts.jsx`
  - `src/pages/CreateCustomerPage.jsx`

### `src/components/Dashboardx.jsx`
- **Default export:** `Dashboardx`
- **Components (detected):** `Dashboardx`
- **External imports:**
  - `react`

### `src/components/DataTable.jsx`

### `src/components/Header.jsx`
- **Default export:** `Header`
- **Components (detected):** `Header`
- **External imports:**
  - `react`

### `src/components/ItemsTable.jsx`
- **Default export:** `ItemsTable`
- **Components (detected):** `ItemsTable`
- **Functions (detected):** `handleAddRow`, `handleDeleteRow`, `handleEditClick`, `handleItemChange`, `handleKeyDown`
- **Used by (reverse deps):**
  - `src/components/BillPreview.jsx`

### `src/components/NavBar.jsx`
- **Components (detected):** `NavItem`
- **Functions (detected):** `onKeyDown`
- **External imports:**
  - `react-router-dom`
  - `bootstrap/dist/css/bootstrap.min.css`
  - `bootstrap/dist/js/bootstrap.bundle.min.js`
- **Local imports:**
  - `../DarkModeContext` → `src/DarkModeContext.jsx`
  - `./NavBar.css` → `src/components/NavBar.css`
- **Depends on (resolved local):**
  - `src/DarkModeContext.jsx`
  - `src/components/NavBar.css`
- **Used by (reverse deps):**
  - `src/routes.jsx`

### `src/components/PrintPreview.jsx`
- **Default export:** `PrintPreview`
- **Components (detected):** `PrintPreview`
- **Local imports:**
  - `./common/utils.js` → `src/components/common/utils.js`
- **Depends on (resolved local):**
  - `src/components/common/utils.js`

### `src/components/Sidebar.jsx`
- **Default export:** `Sidebar`
- **Components (detected):** `Sidebar`
- **External imports:**
  - `react`
- **Local imports:**
  - `./Sidebar.css` → `src/components/Sidebar.css`
- **Depends on (resolved local):**
  - `src/components/Sidebar.css`

### `src/components/Summary.jsx`
- **Default export:** `Summary`
- **Components (detected):** `Summary`
- **Local imports:**
  - `./ViewTables/ViewTables` → `src/components/ViewTables/ViewTables.jsx`
- **Depends on (resolved local):**
  - `src/components/ViewTables/ViewTables.jsx`
- **Used by (reverse deps):**
  - `src/routes.jsx`

### `src/components/TaxSummary.jsx`
- **Default export:** `TaxSummary`
- **Components (detected):** `TaxSummary`
- **Functions (detected):** `calculateHallmarkingTaxes`
- **Used by (reverse deps):**
  - `src/components/BillPreview.jsx`

### `src/components/ViewTables/ViewTables.jsx`
- **Default export:** `ViewTables`
- **Components (detected):** `ViewTables`
- **Functions (detected):** `applyFilters`, `clearFilters`, `ensurePrintFrame`, `formatPrintDateTime`, `handleCancelClick`, `handleCellChange`, `handleDraftFilterChange`, `handleEditClick`, `handlePageChange`, `handlePageSizeChange`, `handlePrint`, `handleRowHover`, `handleSaveClick`, `handleSort`, `loadCustomers`, `run`
- **External imports:**
  - `bootstrap/dist/css/bootstrap.min.css`
  - `bootstrap/dist/js/bootstrap.bundle.min.js`
- **Local imports:**
  - `../../api/index` → `src/api/index.jsx`
  - `./ViewTables.css` → `src/components/ViewTables/ViewTables.css`
  - `./components/SmartSearchBar` → `src/components/ViewTables/components/SmartSearchBar.jsx`
  - `./components/DataTable` → `src/components/ViewTables/components/DataTable.jsx`
  - `./components/FiltersPanel` → `src/components/ViewTables/components/FiltersPanel.jsx`
  - `./hooks/useDebouncedValue` → `src/components/ViewTables/hooks/useDebouncedValue.js`
- **Depends on (resolved local):**
  - `src/api/index.jsx`
  - `src/components/ViewTables/ViewTables.css`
  - `src/components/ViewTables/components/DataTable.jsx`
  - `src/components/ViewTables/components/FiltersPanel.jsx`
  - `src/components/ViewTables/components/SmartSearchBar.jsx`
  - `src/components/ViewTables/hooks/useDebouncedValue.js`
- **Used by (reverse deps):**
  - `src/components/Summary.jsx`
  - `src/pages/Accounts.jsx`
  - `src/pages/Bill.jsx`
  - `src/pages/EntryDashboard.jsx`
  - `src/pages/Journal.jsx`
  - `src/pages/Stock.jsx`

### `src/components/ViewTables/components/DataRow.jsx`
- **Default export:** `DataRow`
- **Components (detected):** `DataRow`
- **External imports:**
  - `react`
- **Local imports:**
  - `../utils` → `src/components/ViewTables/utils.js`
  - `../../common/utils.js` → `src/components/common/utils.js`
- **Depends on (resolved local):**
  - `src/components/ViewTables/utils.js`
  - `src/components/common/utils.js`
- **Used by (reverse deps):**
  - `src/components/ViewTables/components/DataTable.jsx`

### `src/components/ViewTables/components/DataTable.jsx`
- **Default export:** `DataTable`
- **Components (detected):** `DataTable`
- **External imports:**
  - `react`
- **Local imports:**
  - `./DataRow` → `src/components/ViewTables/components/DataRow.jsx`
- **Depends on (resolved local):**
  - `src/components/ViewTables/components/DataRow.jsx`
- **Used by (reverse deps):**
  - `src/components/ViewTables/ViewTables.jsx`

### `src/components/ViewTables/components/FiltersPanel.jsx`
- **Default export:** `FiltersPanel`
- **Components (detected):** `FiltersPanel`
- **External imports:**
  - `react`
- **Used by (reverse deps):**
  - `src/components/ViewTables/ViewTables.jsx`

### `src/components/ViewTables/components/SmartSearchBar.jsx`
- **Default export:** `SmartSearchBar`
- **Components (detected):** `SmartSearchBar`
- **Functions (detected):** `applyNow`, `getCursorInfo`, `onDoc`, `onKeyDown`, `parseSmart`, `replaceToken`
- **Local imports:**
  - `../utils` → `src/components/ViewTables/utils.js`
  - `../SmartSearchBar.css` → `src/components/ViewTables/SmartSearchBar.css`
- **Depends on (resolved local):**
  - `src/components/ViewTables/SmartSearchBar.css`
  - `src/components/ViewTables/utils.js`
- **Used by (reverse deps):**
  - `src/components/ViewTables/ViewTables.jsx`

### `src/components/ViewTables/hooks/useDebouncedValue.js`
- **External imports:**
  - `react`
- **Used by (reverse deps):**
  - `src/components/ViewTables/ViewTables.jsx`

### `src/components/ViewTables/utils.js`
- **Functions (detected):** `datePresetToRange`, `parseRangeOrOp`, `parseTextSmart`, `sameDay`, `sorter`, `toYMD`
- **Used by (reverse deps):**
  - `src/components/ViewTables/components/DataRow.jsx`
  - `src/components/ViewTables/components/SmartSearchBar.jsx`

### `src/components/common/apiService.js`

### `src/components/common/utils.js`
- **Functions (detected):** `convertHundreds`, `convertToWords`, `formatINR`, `getCustomerNameByGSTIN`, `numberToWords`, `round2Decimals`
- **Used by (reverse deps):**
  - `src/components/BillPreview.jsx`
  - `src/components/PrintPreview.jsx`
  - `src/components/ViewTables/components/DataRow.jsx`

### `src/components/styles.jsx`

### `src/main.jsx`
- **External imports:**
  - `react`
  - `react-dom/client`
- **Local imports:**
  - `./routes` → `src/routes.jsx`
  - `./DarkModeContext` → `src/DarkModeContext.jsx`
- **Depends on (resolved local):**
  - `src/DarkModeContext.jsx`
  - `src/routes.jsx`

### `src/pages/Accounts.jsx`
- **Functions (detected):** `handleCustomerSearch`, `handleCustomerSelect`, `loadCustomers`, `loadMetrics`
- **Local imports:**
  - `../api` → `src/api/index.jsx`
  - `../components/ViewTables/ViewTables` → `src/components/ViewTables/ViewTables.jsx`
  - `../components/CreateCustomer` → `src/components/CreateCustomer.jsx`
  - `./Accounts.css` → `src/pages/Accounts.css`
  - `../pages/EntryDashboard.css` → `src/pages/EntryDashboard.css`
- **Depends on (resolved local):**
  - `src/api/index.jsx`
  - `src/components/CreateCustomer.jsx`
  - `src/components/ViewTables/ViewTables.jsx`
  - `src/pages/Accounts.css`
  - `src/pages/EntryDashboard.css`
- **Used by (reverse deps):**
  - `src/routes.jsx`

### `src/pages/AddEntry.jsx`
- **Functions (detected):** `handleChange`, `handleSubmit`
- **External imports:**
  - `react`
  - `axios`

### `src/pages/Bill.jsx`
- **Functions (detected):** `loadBills`
- **Local imports:**
  - `../api` → `src/api/index.jsx`
  - `../components/ViewTables/ViewTables` → `src/components/ViewTables/ViewTables.jsx`
  - `./Bills.css` → `src/pages/Bills.css`
  - `../pages/EntryDashboard.css` → `src/pages/EntryDashboard.css`
- **Depends on (resolved local):**
  - `src/api/index.jsx`
  - `src/components/ViewTables/ViewTables.jsx`
  - `src/pages/Bills.css`
  - `src/pages/EntryDashboard.css`
- **Used by (reverse deps):**
  - `src/routes.jsx`

### `src/pages/CreateCustomerPage.jsx`
- **Local imports:**
  - `../api` → `src/api/index.jsx`
  - `../components/CreateCustomer` → `src/components/CreateCustomer.jsx`
  - `../pages/EntryDashboard.css` → `src/pages/EntryDashboard.css`
- **Depends on (resolved local):**
  - `src/api/index.jsx`
  - `src/components/CreateCustomer.jsx`
  - `src/pages/EntryDashboard.css`
- **Used by (reverse deps):**
  - `src/routes.jsx`

### `src/pages/Dashboard.jsx`
- **Default export:** `EntryDashboard`
- **Components (detected):** `EntryDashboard`
- **External imports:**
  - `react`
- **Local imports:**
  - `./EntryDashboard` → `src/pages/EntryDashboard.jsx`
- **Depends on (resolved local):**
  - `src/pages/EntryDashboard.jsx`
- **Used by (reverse deps):**
  - `src/routes.jsx`

### `src/pages/EntryDashboard.jsx`
- **Default export:** `EntryDashboard`
- **Components (detected):** `EntryDashboard`
- **Functions (detected):** `handleChange`, `handleCustomerSelect`, `handleSubmit`, `loadCustomers`, `renderFields`
- **External imports:**
  - `bootstrap/dist/js/bootstrap.bundle.min.js`
- **Local imports:**
  - `../api/index` → `src/api/index.jsx`
  - `../api/index` → `src/api/index.jsx`
  - `../components/ViewTables/ViewTables` → `src/components/ViewTables/ViewTables.jsx`
  - `./EntryDashboard.css` → `src/pages/EntryDashboard.css`
- **Depends on (resolved local):**
  - `src/api/index.jsx`
  - `src/components/ViewTables/ViewTables.jsx`
  - `src/pages/EntryDashboard.css`
- **Used by (reverse deps):**
  - `src/pages/Dashboard.jsx`
  - `src/routes.jsx`

### `src/pages/Journal.jsx`
- **Local imports:**
  - `../components/ViewTables/ViewTables` → `src/components/ViewTables/ViewTables.jsx`
- **Depends on (resolved local):**
  - `src/components/ViewTables/ViewTables.jsx`
- **Used by (reverse deps):**
  - `src/routes.jsx`

### `src/pages/Stock.jsx`
- **Functions (detected):** `fmt`, `fmtRate`, `loadSummary`, `money`, `toNum`
- **Local imports:**
  - `../api` → `src/api/index.jsx`
  - `../components/ViewTables/ViewTables` → `src/components/ViewTables/ViewTables.jsx`
  - `./Accounts.css` → `src/pages/Accounts.css`
  - `../pages/EntryDashboard.css` → `src/pages/EntryDashboard.css`
- **Depends on (resolved local):**
  - `src/api/index.jsx`
  - `src/components/ViewTables/ViewTables.jsx`
  - `src/pages/Accounts.css`
  - `src/pages/EntryDashboard.css`
- **Used by (reverse deps):**
  - `src/routes.jsx`

### `src/routes.jsx`
- **Default export:** `AppRoutes`
- **Components (detected):** `AppRoutes`
- **External imports:**
  - `react`
  - `react-router-dom`
  - `bootstrap/dist/css/bootstrap.min.css`
- **Local imports:**
  - `./components/NavBar` → `src/components/NavBar.jsx`
  - `./pages/Dashboard` → `src/pages/Dashboard.jsx`
  - `./pages/Stock` → `src/pages/Stock.jsx`
  - `./pages/Bill` → `src/pages/Bill.jsx`
  - `./pages/Journal` → `src/pages/Journal.jsx`
  - `./components/CreateBill` → `src/components/CreateBill.jsx`
  - `./pages/EntryDashboard` → `src/pages/EntryDashboard.jsx`
  - `./pages/Accounts` → `src/pages/Accounts.jsx`
  - `./components/Summary` → `src/components/Summary.jsx`
  - `./pages/CreateCustomerPage` → `src/pages/CreateCustomerPage.jsx`
- **Depends on (resolved local):**
  - `src/components/CreateBill.jsx`
  - `src/components/NavBar.jsx`
  - `src/components/Summary.jsx`
  - `src/pages/Accounts.jsx`
  - `src/pages/Bill.jsx`
  - `src/pages/CreateCustomerPage.jsx`
  - `src/pages/Dashboard.jsx`
  - `src/pages/EntryDashboard.jsx`
  - `src/pages/Journal.jsx`
  - `src/pages/Stock.jsx`
- **Used by (reverse deps):**
  - `src/main.jsx`

### `vite.config.js`
- **External imports:**
  - `vite`
  - `@vitejs/plugin-react`


---
## Other files (listed, not parsed)
- `README.md`
- `docs/CODEBASE_MAP.md`
- `docs/CSS_MAP.md`
- `docs/codebase_map.json`
- `docs/css_map.json`
- `package.json`
- `src/components/BillGenerator.css`
- `src/components/CreateBill.css`
- `src/components/CreateCustomer.css`
- `src/components/ItemsTable.css`
- `src/components/NavBar.css`
- `src/components/Sidebar.css`
- `src/components/ViewTables/SmartSearchBar.css`
- `src/components/ViewTables/ViewTables.css`
- `src/pages/Accounts.css`
- `src/pages/Bills.css`
- `src/pages/EntryDashboard.css`
