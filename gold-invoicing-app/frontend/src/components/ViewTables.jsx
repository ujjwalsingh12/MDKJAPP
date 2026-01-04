import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { fetchAll, check, fetchTableSchema } from "../api/index";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap/dist/js/bootstrap.bundle.min.js";
import "./ViewTables.css";
import { getCustomerNameByGSTIN } from "../components/common/utils.js";

const normalize = (v) => (v ?? "").toString().trim();

const formatFriendlyDate = (dateStr) => {
    if (!dateStr) return "N/A";
    const date = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    const sameDay = (d1, d2) =>
        d1.getFullYear() === d2.getFullYear() &&
        d1.getMonth() === d2.getMonth() &&
        d1.getDate() === d2.getDate();

    if (sameDay(date, today)) return "Today";
    if (sameDay(date, yesterday)) return "Yesterday";
    return date.toLocaleDateString();
};

const DataRow = React.memo(function DataRow({
    row,
    rowIndex,
    handleCellChange,
    handleEditClick,
    handleSaveClick,
    handleCancelClick,
    selectedRowIndex,
    handleRowHover,
    tableLayout,
    customers,
}) {
    return (
        <tr
            className={`view-tables__row ${selectedRowIndex === rowIndex ? "view-tables__row--active" : ""}`}
            onMouseEnter={() => handleRowHover(rowIndex)}
        >
            <td></td>
            {tableLayout.map((column) => (
                <td key={column.key} className="view-tables__cell">
                    {row.isEditing && column.editable ? (
                        <input
                            type={column.type === "number" ? "number" : column.type === "date" ? "date" : "text"}
                            className="view-tables__input"
                            value={row[column.key] || ""}
                            onChange={(e) => handleCellChange(rowIndex, column.key, e.target.value)}
                        />
                    ) : column.type === "date" ? (
                        formatFriendlyDate(row[column.key])
                    ) : column.key === "gstin" ? (
                        getCustomerNameByGSTIN(customers, row[column.key])
                    ) : column.key === "amount" ? (
                        new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(row[column.key] || 0)
                    ) : (
                        row[column.key]
                    )}
                </td>
            ))}
            <td className="view-tables__cell">
                <button
                    className={`view-tables__button ${row.isEditing ? "view-tables__button--save" : "view-tables__button--edit"}`}
                    onClick={() => (row.isEditing ? handleSaveClick(rowIndex) : handleEditClick(rowIndex))}
                >
                    {row.isEditing ? "Save" : "Edit"}
                </button>
            </td>
            <td className="view-tables__cell">
                {row.isEditing && (
                    <button className="view-tables__button view-tables__button--cancel" onClick={() => handleCancelClick(rowIndex)}>
                        Cancel
                    </button>
                )}
            </td>
        </tr>
    );
});

const DataTable = React.memo(function DataTable({
    data,
    handleCellChange,
    handleEditClick,
    handleSaveClick,
    handleCancelClick,
    selectedRowIndex,
    handleRowHover,
    handleSort,
    tableLayout,
    params,
    customers,
}) {
    return (
        <table className="view-tables__table">
            <thead className="view-tables">
                <tr className="view-tables__header-row">
                    <th className="view-tables__header-cell">ID</th>
                    {tableLayout.map((column) => (
                        <th
                            key={column.key}
                            className="view-tables__header-cell view-tables__header-cell--sortable"
                            onClick={() => handleSort(column.key)}
                            style={{ cursor: "pointer" }}
                        >
                            {column.label} {params.sort_by === column.key ? (params.sort_order === "asc" ? "↑" : "↓") : ""}
                        </th>
                    ))}
                    <th className="view-tables__header-cell">Edit</th>
                    <th className="view-tables__header-cell">Cancel</th>
                </tr>
            </thead>
            <tbody className="view-tables__body">
                {data.map((row, rowIndex) => (
                    <DataRow
                        key={rowIndex}
                        row={row}
                        rowIndex={rowIndex}
                        handleCellChange={handleCellChange}
                        handleEditClick={handleEditClick}
                        handleSaveClick={handleSaveClick}
                        handleCancelClick={handleCancelClick}
                        selectedRowIndex={selectedRowIndex}
                        handleRowHover={handleRowHover}
                        tableLayout={tableLayout}
                        customers={customers}
                    />
                ))}
            </tbody>
        </table>
    );
});

const FiltersPanel = React.memo(function FiltersPanel({ layout, draft, onChange, onApply, onClear }) {
    if (!layout?.length) return null;

    return (
        <div className="view-tables__filters-panel" style={{ margin: "10px 0 14px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <strong style={{ opacity: 0.9 }}>Filters</strong>
                <button type="button" className="view-tables__button" onClick={onApply}>
                    Apply
                </button>
                <button type="button" className="view-tables__button" onClick={onClear}>
                    Clear
                </button>
            </div>

            <div style={{ marginTop: 10, overflowX: "auto" }}>
                <table className="view-tables__table" style={{ marginBottom: 0 }}>
                    <thead>
                        <tr className="view-tables__header-row">
                            {layout.map((col) => (
                                <th key={col.key} className="view-tables__header-cell">
                                    {col.label}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        <tr className="view-tables__filter-row">
                            {layout.map((col) => {
                                const f = draft?.[col.key] || {};

                                if (col.type === "number") {
                                    return (
                                        <td key={col.key} className="view-tables__cell">
                                            <div style={{ display: "flex", gap: 6 }}>
                                                <input
                                                    className="view-tables__input"
                                                    type="number"
                                                    placeholder="min"
                                                    value={f.min ?? ""}
                                                    onChange={(e) => onChange(col.key, { ...f, min: e.target.value })}
                                                />
                                                <input
                                                    className="view-tables__input"
                                                    type="number"
                                                    placeholder="max"
                                                    value={f.max ?? ""}
                                                    onChange={(e) => onChange(col.key, { ...f, max: e.target.value })}
                                                />
                                            </div>
                                        </td>
                                    );
                                }

                                if (col.type === "date") {
                                    return (
                                        <td key={col.key} className="view-tables__cell">
                                            <div style={{ display: "flex", gap: 6 }}>
                                                <input
                                                    className="view-tables__input"
                                                    type="date"
                                                    value={f.min ?? ""}
                                                    onChange={(e) => onChange(col.key, { ...f, min: e.target.value })}
                                                />
                                                <input
                                                    className="view-tables__input"
                                                    type="date"
                                                    value={f.max ?? ""}
                                                    onChange={(e) => onChange(col.key, { ...f, max: e.target.value })}
                                                />
                                            </div>
                                        </td>
                                    );
                                }

                                return (
                                    <td key={col.key} className="view-tables__cell">
                                        <input
                                            className="view-tables__input"
                                            type="text"
                                            placeholder="exact..."
                                            value={f.value ?? ""}
                                            onChange={(e) => onChange(col.key, { value: e.target.value })}
                                        />
                                    </td>
                                );
                            })}
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
    );
});

/** Debounce any value (used for applied filters only) */
const useDebouncedValue = (value, delayMs = 350) => {
    const [debounced, setDebounced] = useState(value);
    useEffect(() => {
        const t = setTimeout(() => setDebounced(value), delayMs);
        return () => clearTimeout(t);
    }, [value, delayMs]);
    return debounced;
};

const stableStringify = (obj) => {
    const seen = new WeakSet();
    const sorter = (x) => {
        if (x === null || x === undefined) return x;
        if (typeof x !== "object") return x;
        if (seen.has(x)) return "[Circular]";
        seen.add(x);
        if (Array.isArray(x)) return x.map(sorter);
        const keys = Object.keys(x).sort();
        const out = {};
        for (const k of keys) out[k] = sorter(x[k]);
        return out;
    };
    return JSON.stringify(sorter(obj));
};

const buildApiParamsFromFilters = (tableLayout, appliedFilters) => {
    const apiParams = {};
    if (!tableLayout?.length || !appliedFilters) return apiParams;

    const dateCols = tableLayout.filter((c) => c.type === "date");
    const rangeDateKey =
        dateCols.find((c) => c.key === "dated")?.key ||
        dateCols.find((c) => c.key === "date")?.key ||
        dateCols[0]?.key ||
        null;

    let chosenRangeKey = null;
    for (const c of dateCols) {
        const f = appliedFilters[c.key];
        if (!f) continue;
        if (normalize(f.min) || normalize(f.max)) {
            chosenRangeKey = c.key;
            break;
        }
    }
    if (!chosenRangeKey) chosenRangeKey = rangeDateKey;

    for (const col of tableLayout) {
        const f = appliedFilters[col.key];
        if (!f) continue;

        if (col.type === "number") {
            const min = normalize(f.min);
            const max = normalize(f.max);
            if (min && max && min === max) apiParams[col.key] = min;
            continue;
        }

        if (col.type === "date") {
            const min = normalize(f.min);
            const max = normalize(f.max);
            if (min && max && min === max) apiParams[col.key] = min;
            if (col.key === chosenRangeKey) {
                if (min) apiParams.start_date = min;
                if (max) apiParams.end_date = max;
            }
            continue;
        }

        const val = normalize(f.value);
        if (val) apiParams[col.key] = val;
    }

    return apiParams;
};

const buildEmptyFilters = (layout) => {
    const f = {};
    for (const c of layout) {
        if (c.type === "number" || c.type === "date") f[c.key] = { min: "", max: "" };
        else f[c.key] = { value: "" };
    }
    return f;
};

const sanitizeApiParams = (p) => {
    const out = {};
    for (const [k, v] of Object.entries(p || {})) {
        if (v === undefined || v === null || v === "") continue;
        if (k === "signal") continue;
        out[k] = v;
    }
    return out;
};

const ViewTables = ({ tableName, initialParams = {} }) => {
    const [data, setData] = useState([]);
    const [sdata, setsData] = useState([]);
    const [tableLayout, setTableLayout] = useState([]);
    const [schemaReady, setSchemaReady] = useState(false);

    const [selectedRowIndex, setSelectedRowIndex] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [customers, setCustomers] = useState([]);

    const [params, setParams] = useState({
        page: 1,
        page_size: 10,
        sort_by: "id",
        sort_order: "desc",
        ...initialParams,
    });

    const [draftFilters, setDraftFilters] = useState({});
    const [appliedFilters, setAppliedFilters] = useState({});

    const reqIdRef = useRef(0);

    useEffect(() => {
        const loadCustomers = async () => {
            try {
                const res = await fetchAll("customer_details", { page: 1, page_size: 100 });
                setCustomers(res.data);
            } catch (err) {
                console.error("Failed to load customers:", err);
            }
        };
        loadCustomers();
    }, []);

    useEffect(() => {
        let alive = true;

        const run = async () => {
            setSchemaReady(false);
            setError(null);

            setData([]);
            setsData([]);
            setTableLayout([]);
            setSelectedRowIndex(null);

            setParams({
                page: 1,
                page_size: 10,
                sort_by: null,
                sort_order: "asc",
                ...initialParams,
            });

            try {
                const response = await fetchTableSchema(tableName);
                if (!alive) return;

                const schema = response.data.schema || [];
                const layout = schema.map((column) => ({
                    key: column.column_name,
                    label: column.column_name.toUpperCase(),
                    type:
                        column.data_type === "integer" || column.data_type === "numeric"
                            ? "number"
                            : column.data_type === "date" || column.data_type === "timestamp without time zone"
                                ? "date"
                                : "text",
                    editable: true,
                }));

                setTableLayout(layout);

                const empty = buildEmptyFilters(layout);
                setDraftFilters(empty);
                setAppliedFilters(empty);

                setSchemaReady(true);
            } catch (err) {
                console.error(`Error fetching schema for table: ${tableName}`, err);
                if (!alive) return;
                setError("Failed to fetch table schema");
                setSchemaReady(false);
            }
        };

        run();
        return () => {
            alive = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tableName]);

    const debouncedAppliedFilters = useDebouncedValue(appliedFilters, 350);

    const filterParams = useMemo(() => {
        if (!schemaReady) return {};
        return buildApiParamsFromFilters(tableLayout, debouncedAppliedFilters);
    }, [schemaReady, tableLayout, debouncedAppliedFilters]);

    const effectiveQuery = useMemo(() => {
        if (!schemaReady) return null;
        return {
            tableName,
            params: sanitizeApiParams({
                ...params,
                ...filterParams,
            }),
        };
    }, [schemaReady, tableName, params, filterParams]);

    const serializedQuery = useMemo(() => {
        if (!effectiveQuery) return "";
        return stableStringify(effectiveQuery);
    }, [effectiveQuery]);

    const fetchData = useCallback(async () => {
        if (!schemaReady) return;

        const myReqId = ++reqIdRef.current;

        setLoading(true);
        setError(null);

        try {
            const qp = effectiveQuery?.params || {};
            const response = await fetchAll(tableName, qp);

            if (myReqId !== reqIdRef.current) return;

            if (Array.isArray(response.data)) {
                setData(response.data);
                setsData(JSON.parse(JSON.stringify(response.data)));
            } else {
                setData([]);
                setsData([]);
            }
        } catch (err) {
            if (myReqId !== reqIdRef.current) return;
            setError(err?.message || "Failed to fetch data");
        } finally {
            if (myReqId === reqIdRef.current) setLoading(false);
        }
    }, [schemaReady, tableName, effectiveQuery]);

    useEffect(() => {
        if (!schemaReady) return;
        if (!serializedQuery) return;
        fetchData();
    }, [schemaReady, serializedQuery, fetchData]);

    const handleSort = (column) => {
        setParams((prev) => ({
            ...prev,
            sort_by: column,
            sort_order: prev.sort_by === column && prev.sort_order === "asc" ? "desc" : "asc",
            page: 1,
        }));
    };

    const handlePageChange = (newPage) => {
        setParams((prev) => ({ ...prev, page: Math.max(1, newPage) }));
    };

    const handlePageSizeChange = (e) => {
        const newPageSize = parseInt(e.target.value, 10) || 10;
        setParams((prev) => ({ ...prev, page_size: newPageSize, page: 1 }));
    };

    const handleCellChange = (rowIndex, columnKey, value) => {
        setData((prev) => {
            const next = [...prev];
            next[rowIndex] = { ...next[rowIndex], [columnKey]: value };
            return next;
        });
    };

    const handleRowHover = (rowIndex) => {
        setSelectedRowIndex(rowIndex);
    };

    const handleSaveClick = async (rowIndex) => {
        const cleanRowData = { ...data[rowIndex] };
        delete cleanRowData.isEditing;

        try {
            await check(tableName, cleanRowData);
            alert("Record updated successfully");
            await fetchData();
        } catch (error) {
            setError("Failed to update record. Please try again.");
        }
    };

    const handleEditClick = (rowIndex) => {
        setData((prev) => {
            const next = [...prev];
            next[rowIndex] = { ...next[rowIndex], isEditing: true };
            return next;
        });
        setsData(JSON.parse(JSON.stringify(data)));
    };

    const handleCancelClick = (rowIndex) => {
        const restored = JSON.parse(JSON.stringify(sdata));
        restored[rowIndex].isEditing = false;
        setData(restored);
    };

    const handleDraftFilterChange = (colKey, nextVal) => {
        setDraftFilters((prev) => ({ ...prev, [colKey]: nextVal }));
    };

    const applyFilters = () => {
        setAppliedFilters(draftFilters);
        setParams((prev) => ({ ...prev, page: 1 }));
    };

    const clearFilters = () => {
        const empty = buildEmptyFilters(tableLayout);
        setDraftFilters(empty);
        setAppliedFilters(empty);
        setParams((prev) => ({ ...prev, page: 1 }));
    };

    return (
        <div className="view-tables">
            <h3 className="view-tables__title">Viewing Table: {tableName}</h3>

            {error && <div className="view-tables__alert view-tables__alert--error">{error}</div>}

            <FiltersPanel
                layout={tableLayout}
                draft={draftFilters}
                onChange={handleDraftFilterChange}
                onApply={applyFilters}
                onClear={clearFilters}
            />

            <div style={{ position: "relative" }}>
                {loading && (
                    <div
                        style={{
                            position: "absolute",
                            inset: 0,
                            background: "rgba(255,255,255,0.55)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            zIndex: 10,
                            pointerEvents: "none",
                        }}
                    >
                        <div className="view-tables__loading">Loading...</div>
                    </div>
                )}

                <div className="view-tables__controls">
                    <label className="view-tables__label">Page Size: </label>
                    <select className="view-tables__select" value={params.page_size} onChange={handlePageSizeChange}>
                        <option value={5}>5</option>
                        <option value={10}>10</option>
                        <option value={20}>20</option>
                        <option value={50}>50</option>
                    </select>
                </div>

                <DataTable
                    data={data}
                    handleCellChange={handleCellChange}
                    handleEditClick={handleEditClick}
                    handleSaveClick={handleSaveClick}
                    handleCancelClick={handleCancelClick}
                    tableLayout={tableLayout}
                    handleSort={handleSort}
                    params={params}
                    handleRowHover={handleRowHover}
                    selectedRowIndex={selectedRowIndex}
                    customers={customers}
                />

                <div className="view-tables__pagination">
                    <button
                        className="view-tables__button view-tables__button--prev"
                        onClick={() => handlePageChange(params.page - 1)}
                        disabled={params.page === 1}
                    >
                        Previous
                    </button>
                    <span className="view-tables__pagination-info">Page {params.page}</span>
                    <button
                        className="view-tables__button view-tables__button--next"
                        onClick={() => handlePageChange(params.page + 1)}
                        disabled={data.length < params.page_size}
                    >
                        Next
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ViewTables;