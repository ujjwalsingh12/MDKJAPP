// Reads the active company from localStorage (set once per page load — we always
// reload on company switch, so this value is always fresh).
// All existing imports across the app continue to work unchanged.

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
