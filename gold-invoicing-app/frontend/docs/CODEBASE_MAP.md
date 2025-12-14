# Codebase Map
- Project root: `/Users/ujjwalsingh/development/MDKJ/MDKJAPP/gold-invoicing-app/frontend`
- Generated: `2025-12-14T22:46:13.659599`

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
  - `src/components/ViewTables.jsx`
  - `src/pages/Accounts.jsx`
  - `src/pages/CreateCustomerPage.jsx`
  - `src/pages/EntryDashboard.jsx`

### `src/components/BillHeaderForm.jsx`
- **Default export:** `BillHeaderForm`
- **Components (detected):** `BillHeaderForm`
- **Used by (reverse deps):**
  - `src/components/ReceiptPage.jsx`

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
- **Used by (reverse deps):**
  - `src/components/ReceiptPage.jsx`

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
  - `../pages/EntryDashboard.css` → `src/pages/EntryDashboard.css`
- **Depends on (resolved local):**
  - `src/api/index.jsx`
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
  - `src/components/ReceiptPage.jsx`

### `src/components/NavBar.jsx`
- **Components (detected):** `NavItem`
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
- **Used by (reverse deps):**
  - `src/components/ReceiptPage.jsx`

### `src/components/ReceiptPage.jsx`
- **Default export:** `ReceiptPage`
- **Components (detected):** `ReceiptPage`
- **Functions (detected):** `calculateTotals`, `defaultItem`, `handleAddRow`, `handleCustomerSearch`, `handleCustomerSelect`, `handleDeleteRow`, `handleEditClick`, `handleHallmarkingChargesChange`, `handleHallmarkingPiecesChange`, `handleHeaderChange`, `handleItemChange`, `handleKeyDown`
- **External imports:**
  - `react-dom/server`
- **Local imports:**
  - `./BillHeaderForm` → `src/components/BillHeaderForm.jsx`
  - `./ItemsTable` → `src/components/ItemsTable.jsx`
  - `./TaxSummary` → `src/components/TaxSummary.jsx`
  - `./PrintPreview` → `src/components/PrintPreview.jsx`
  - `./styles` → `src/components/styles.jsx`
  - `./BillPreview` → `src/components/BillPreview.jsx`
- **Depends on (resolved local):**
  - `src/components/BillHeaderForm.jsx`
  - `src/components/BillPreview.jsx`
  - `src/components/ItemsTable.jsx`
  - `src/components/PrintPreview.jsx`
  - `src/components/TaxSummary.jsx`
  - `src/components/styles.jsx`
- **Used by (reverse deps):**
  - `src/routes.jsx`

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
  - `./ViewTables` → `src/components/ViewTables.jsx`
- **Depends on (resolved local):**
  - `src/components/ViewTables.jsx`
- **Used by (reverse deps):**
  - `src/routes.jsx`

### `src/components/TaxSummary.jsx`
- **Default export:** `TaxSummary`
- **Components (detected):** `TaxSummary`
- **Functions (detected):** `calculateHallmarkingTaxes`
- **Used by (reverse deps):**
  - `src/components/BillPreview.jsx`
  - `src/components/ReceiptPage.jsx`

### `src/components/ViewTables.jsx`
- **Default export:** `ViewTables`
- **Components (detected):** `ViewTables`
- **Functions (detected):** `fetchData`, `fetchSchema`, `formatFriendlyDate`, `handleCancelClick`, `handleCellChange`, `handleEditClick`, `handlePageChange`, `handlePageSizeChange`, `handleRowHover`, `handleSaveClick`, `handleSort`, `sameDay`
- **External imports:**
  - `bootstrap/dist/css/bootstrap.min.css`
  - `bootstrap/dist/js/bootstrap.bundle.min.js`
- **Local imports:**
  - `../api/index` → `src/api/index.jsx`
  - `./ViewTables.css` → `src/components/ViewTables.css`
- **Depends on (resolved local):**
  - `src/api/index.jsx`
  - `src/components/ViewTables.css`
- **Used by (reverse deps):**
  - `src/components/Summary.jsx`
  - `src/pages/Accounts.jsx`
  - `src/pages/Bill.jsx`
  - `src/pages/CreateCustomerPage.jsx`
  - `src/pages/EntryDashboard.jsx`
  - `src/pages/Journal.jsx`
  - `src/pages/Stock.jsx`

### `src/components/common/apiService.js`

### `src/components/common/utils.js`
- **Default export:** `convertToWords`
- **Functions (detected):** `convertHundreds`, `convertToWords`, `formatINR`, `numberToWords`, `round2Decimals`
- **Used by (reverse deps):**
  - `src/components/BillPreview.jsx`
  - `src/components/PrintPreview.jsx`

### `src/components/styles.jsx`
- **Used by (reverse deps):**
  - `src/components/ReceiptPage.jsx`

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
  - `../components/ViewTables` → `src/components/ViewTables.jsx`
  - `../components/CreateCustomer` → `src/components/CreateCustomer.jsx`
  - `./Accounts.css` → `src/pages/Accounts.css`
  - `../pages/EntryDashboard.css` → `src/pages/EntryDashboard.css`
- **Depends on (resolved local):**
  - `src/api/index.jsx`
  - `src/components/CreateCustomer.jsx`
  - `src/components/ViewTables.jsx`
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
- **Local imports:**
  - `../components/ViewTables` → `src/components/ViewTables.jsx`
- **Depends on (resolved local):**
  - `src/components/ViewTables.jsx`
- **Used by (reverse deps):**
  - `src/routes.jsx`

### `src/pages/CreateCustomerPage.jsx`
- **Functions (detected):** `handleCustomerSearch`, `handleCustomerSelect`, `loadCustomers`, `loadMetrics`
- **Local imports:**
  - `../api` → `src/api/index.jsx`
  - `../components/ViewTables` → `src/components/ViewTables.jsx`
  - `../components/CreateCustomer` → `src/components/CreateCustomer.jsx`
  - `./Accounts.css` → `src/pages/Accounts.css`
  - `../pages/EntryDashboard.css` → `src/pages/EntryDashboard.css`
- **Depends on (resolved local):**
  - `src/api/index.jsx`
  - `src/components/CreateCustomer.jsx`
  - `src/components/ViewTables.jsx`
  - `src/pages/Accounts.css`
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
  - `../components/ViewTables` → `src/components/ViewTables.jsx`
  - `./EntryDashboard.css` → `src/pages/EntryDashboard.css`
- **Depends on (resolved local):**
  - `src/api/index.jsx`
  - `src/components/ViewTables.jsx`
  - `src/pages/EntryDashboard.css`
- **Used by (reverse deps):**
  - `src/pages/Dashboard.jsx`
  - `src/routes.jsx`

### `src/pages/Journal.jsx`
- **Local imports:**
  - `../components/ViewTables` → `src/components/ViewTables.jsx`
- **Depends on (resolved local):**
  - `src/components/ViewTables.jsx`
- **Used by (reverse deps):**
  - `src/routes.jsx`

### `src/pages/Stock.jsx`
- **Local imports:**
  - `../components/ViewTables` → `src/components/ViewTables.jsx`
- **Depends on (resolved local):**
  - `src/components/ViewTables.jsx`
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
  - `./components/ReceiptPage` → `src/components/ReceiptPage.jsx`
  - `./pages/EntryDashboard` → `src/pages/EntryDashboard.jsx`
  - `./pages/Accounts` → `src/pages/Accounts.jsx`
  - `./components/Summary` → `src/components/Summary.jsx`
  - `./pages/CreateCustomerPage` → `src/pages/CreateCustomerPage.jsx`
- **Depends on (resolved local):**
  - `src/components/CreateBill.jsx`
  - `src/components/NavBar.jsx`
  - `src/components/ReceiptPage.jsx`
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
- `src/components/ItemsTable.css`
- `src/components/NavBar.css`
- `src/components/Sidebar.css`
- `src/components/ViewTables.css`
- `src/pages/Accounts.css`
- `src/pages/EntryDashboard.css`
