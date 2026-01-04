import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { fetchAll, check, fetchTableSchema } from "../../api/index";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap/dist/js/bootstrap.bundle.min.js";
import "./ViewTables.css";

import DataTable from "./components/DataTable";
import FiltersPanel from "./components/FiltersPanel";
import { useDebouncedValue } from "./hooks/useDebouncedValue";

import {
    buildApiParamsFromFilters,
    buildEmptyFilters,
    sanitizeApiParams,
    stableStringify,
} from "./utils";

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

    // customers (for gstin -> name display)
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

    // schema + layout + init filters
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

    // UI handlers
    const handleSort = (column) => {
        setParams((prev) => ({
            ...prev,
            sort_by: column,
            sort_order: prev.sort_by === column && prev.sort_order === "asc" ? "desc" : "asc",
            page: 1,
        }));
    };

    const handlePageChange = (newPage) => setParams((prev) => ({ ...prev, page: Math.max(1, newPage) }));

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

    const handleRowHover = (rowIndex) => setSelectedRowIndex(rowIndex);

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

            {/* Everything that should print lives inside this */}
            <div className="view-tables__print-area">
                {/* Print-only header (CSS will show only in print) */}
                <div className="view-tables__print-header">MDKJ JEWELLERS</div>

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
        </div>
    );
};

export default ViewTables;