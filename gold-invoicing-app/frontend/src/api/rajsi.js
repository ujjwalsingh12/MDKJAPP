import { makeApi } from './_factory';

const API_BASE = import.meta.env.VITE_API_BASE ?? 'http://localhost:5003/api/queries';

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
} = makeApi(API_BASE, { 'X-Company': 'rajsi' });
