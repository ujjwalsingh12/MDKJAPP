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

        updateRecord: async (table, data) => {
            // Tables with non-standard primary key columns
            const PK_MAP = { customer_details: 'cust_id', remarks: 'remark_id' };
            const pkField = PK_MAP[table] || 'id';
            const pkValue = data[pkField];

            let response;
            if (table === 'customer_details') {
                // Direct PUT endpoint — doesn't go through the journal stored proc
                response = await instance.put(`/customer_details/update/${pkValue}`, data);
            } else {
                response = await instance.post('/journal/update', {
                    ...data,
                    entry_type: table,
                    entry_id: pkValue,
                });
            }

            // Surface application-level errors (backend returns 200 + {status:'error'})
            const body = response.data;
            if (body?.status === 'error') throw new Error(body.message || 'Update failed');
            return response;
        },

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
