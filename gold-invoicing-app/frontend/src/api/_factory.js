import axios from 'axios';

export function makeApi(baseURL, defaultHeaders = {}) {
    const instance = axios.create({ baseURL, headers: defaultHeaders });

    const sanitizeResponse = (data) => {
        if (Array.isArray(data)) {
            return data.map((row) =>
                Object.fromEntries(
                    Object.entries(row).map(([key, value]) => [
                        key,
                        isNaN(value) && typeof value === 'number' ? null : value,
                    ])
                )
            );
        } else if (typeof data === 'object' && data !== null) {
            return Object.fromEntries(
                Object.entries(data).map(([key, value]) => [
                    key,
                    isNaN(value) && typeof value === 'number' ? null : value,
                ])
            );
        }
        return data;
    };

    return {
        insertUnifiedEntry: (data) =>
            instance.post('/journal/entry', data),

        fetchAll: (table, params = {}) =>
            instance.get(`/${table}/all`, { params }),

        addRecord: (table, data) =>
            instance.post(`/${table}/add`, data),

        fetchTableSchema: (table) =>
            instance.get(`/${table}/schema`),

        sanitizeResponse,

        fetchAllSanitized: async (table, params = {}) => {
            const response = await instance.get(`/${table}/all`, { params });
            return sanitizeResponse(response.data);
        },

        updateRecord: async (table, data) =>
            instance.post('/journal/update', {
                ...data,
                entry_type: table,
                entry_id: data['id'],
            }),

        deleteRecord: (table, id, remark_text = null) =>
            instance.post('/journal/delete', {
                entry_type: table,
                entry_id: id,
                remark_text,
            }),

        createCustomer: (customerData) =>
            instance.post('/customer_details/add', customerData),

        submitBill: (billHeader, items, totals) =>
            instance.post('/bill/submit', { bill_header: billHeader, items, totals }),

        fetchStockSummary: () =>
            instance.get('/stock_summary/all'),

        recalculateStockSummary: () =>
            instance.post('/stock_summary/recalculate'),
    };
}
