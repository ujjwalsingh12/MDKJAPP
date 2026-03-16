import { makeApi } from './_factory';

const API_BASE = 'http://localhost:5003/api/queries';

// No extra headers yet — backend dual-pool pending.
// When ready: makeApi(API_BASE, { 'X-Company': 'rajsi' })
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
