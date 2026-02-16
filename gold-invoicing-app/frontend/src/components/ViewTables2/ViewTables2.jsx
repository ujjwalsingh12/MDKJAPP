import React, { useMemo, useState, useCallback } from "react";
import { check } from "../../api/index";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap/dist/js/bootstrap.bundle.min.js";
import "./ViewTables2.css";

import SmartSearchBar from "./components/SmartSearchBar";
import DataTable from "./components/DataTable";
import FiltersPanel from "./components/FiltersPanel";

import { stableStringify } from "./utils";

import { useCustomers } from "./hooks/useCustomers";
import { useTableSchema } from "./hooks/useTableSchema";
import { useTableData } from "./hooks/useTableData";
import { useRowEditing } from "./hooks/useRowEditing";
import { useTablePrint } from "./hooks/useTablePrint";

const DEFAULT_PARAMS = {
    page: 1,
    page_size: 10,
    sort_by: "id",
    sort_order: "desc",
};

/**
 * Type-aware empty filters that match the NEW FiltersPanel shapes:
 * - text:   { mode: "exact", value: "" }
 * - number: { min: "", max: "", inclusive: true }
 * - date:   { fromParts: {year:"",month:"",day:""}, toParts: {...}, from:"", to:"" }
 */
const buildEmptyFilters = (tableLayout) => {
    const empty = {};
    (tableLayout || []).forEach((c) => {
        if (c.type === "number") {
            empty[c.key] = { min: "", max: "", inclusive: true };
            return;
        }
        if (c.type === "date") {
            empty[c.key] = {
                fromParts: { year: "", month: "", day: "" },
                toParts: { year: "", month: "", day: "" },
                from: "",
                to: "",
            };
            return;
        }
        empty[c.key] = { mode: "exact", value: "" };
    });
    return empty;
};

/**
 * Normalize what FiltersPanel produces -> what your data layer likely expects.
 * Adjust this mapping if your backend expects different keys.
 *
 * Output here is conservative: uses {min,max} for number/date ranges,
 * and {op,value} for text.
 */
const normalizeFiltersForApi = (layout, draft) => {
    const out = {};

    for (const col of layout || []) {
        const f = draft?.[col.key] || {};

        if (col.type === "date") {
            // New FiltersPanel stores normalized strings on f.from/f.to
            out[col.key] = {
                min: f.from || "",
                max: f.to || "",
            };
            continue;
        }

        if (col.type === "number") {
            out[col.key] = {
                min: f.min ?? "",
                max: f.max ?? "",
                // keep inclusive if your backend supports it; otherwise harmless extra
                inclusive: f.inclusive ?? true,
            };
            continue;
        }

        // text
        const mode = f.mode || "exact";
        const value = f.value ?? "";

        // If your backend ONLY supports exact, change everything to "=" here.
        const opMap = {
            exact: "=",
            contains: "contains",
            startsWith: "startsWith",
            endsWith: "endsWith",
        };

        out[col.key] = { op: opMap[mode] || "=", value };
    }

    return out;
};

const ViewTables2 = ({ tableName, initialParams = {} }) => {
    const [smartQuery, setSmartQuery] = useState("");

    // ✅ NEW: toggles for showing/hiding bars
    const [showSearchBar, setShowSearchBar] = useState(false);
    const [showFiltersBar, setShowFiltersBar] = useState(false);

    // Stabilize initialParams so it doesn't trigger schema resets on every render
    const initialParamsKey = useMemo(() => stableStringify(initialParams), [initialParams]);

    const { customers } = useCustomers();

    const {
        tableLayout,
        schemaReady,
        error: schemaError,
        setSchemaError,
        draftFilters,
        setDraftFilters,
        appliedFilters,
        setAppliedFilters,
    } = useTableSchema({ tableName, initialParamsKey });

    const {
        params,
        setParams,
        data,
        setData,
        sdata,
        setSdata,
        selectedRowIndex,
        setSelectedRowIndex,
        loading,
        error: dataError,
        setDataError,
        fetchData,
        applySmartPatchAndFetch,
    } = useTableData({
        tableName,
        initialParams,
        schemaReady,
        tableLayout,
        appliedFilters,
        setAppliedFilters,
        setDraftFilters,
    });

    const { handleCellChange, handleEditClick, handleCancelClick, handleSaveClick } = useRowEditing({
        tableName,
        data,
        setData,
        sdata,
        setSdata,
        fetchData,
        setError: setDataError,
        checkFn: check,
    });

    const { handlePrint } = useTablePrint({ tableName });

    const error = schemaError || dataError;

    // ------------------- UI handlers -------------------
    const handleSort = useCallback(
        (column) => {
            setParams((prev) => ({
                ...prev,
                sort_by: column,
                sort_order: prev.sort_by === column && prev.sort_order === "asc" ? "desc" : "asc",
                page: 1,
            }));
        },
        [setParams]
    );

    const handlePageChange = useCallback(
        (newPage) => setParams((prev) => ({ ...prev, page: Math.max(1, newPage) })),
        [setParams]
    );

    const handlePageSizeChange = useCallback(
        (e) => {
            const newPageSize = parseInt(e.target.value, 10) || 10;
            setParams((prev) => ({ ...prev, page_size: newPageSize, page: 1 }));
        },
        [setParams]
    );

    const handleRowHover = useCallback((rowIndex) => setSelectedRowIndex(rowIndex), [setSelectedRowIndex]);

    const handleDraftFilterChange = useCallback(
        (colKey, nextVal) => {
            setDraftFilters((prev) => ({ ...prev, [colKey]: nextVal }));
        },
        [setDraftFilters]
    );

    const applyFilters = useCallback(() => {
        // ✅ key fix: normalize NEW filter shapes into what your data layer expects
        const normalized = normalizeFiltersForApi(tableLayout, draftFilters);
        setAppliedFilters(normalized);
        setParams((prev) => ({ ...prev, page: 1 }));
    }, [tableLayout, draftFilters, setAppliedFilters, setParams]);

    const clearFilters = useCallback(() => {
        // ✅ key fix: clear in NEW filter shape so UI + logic stay aligned
        const emptyDraft = buildEmptyFilters(tableLayout);
        setDraftFilters(emptyDraft);

        // appliedFilters should be in normalized/API shape
        const emptyApplied = normalizeFiltersForApi(tableLayout, emptyDraft);
        setAppliedFilters(emptyApplied);

        setParams((prev) => ({ ...prev, page: 1 }));
    }, [tableLayout, setDraftFilters, setAppliedFilters, setParams]);

    return (
        <div className="vt-scope">
            <div className="view-tables">
                <h3 className="view-tables__title">Viewing Table: {tableName}</h3>

                {error && <div className="view-tables__alert view-tables__alert--error">{error}</div>}

                <div className="view-tables__print-area">
                    <div className="view-tables__print-header">MDKJ JEWELLERS</div>

                    {/* ✅ NEW: toggles + existing controls */}
                    <div className="view-tables__controls">
                        <button
                            type="button"
                            className="view-tables__button"
                            onClick={() => setShowSearchBar((v) => !v)}
                        >
                            {showSearchBar ? "Hide Search" : "Show Search"}
                        </button>

                        <button
                            type="button"
                            className="view-tables__button"
                            onClick={() => setShowFiltersBar((v) => !v)}
                            style={{ marginLeft: 8 }}
                        >
                            {showFiltersBar ? "Hide Filters" : "Show Filters"}
                        </button>

                        <label className="view-tables__label" style={{ marginLeft: 12 }}>
                            Page Size:
                        </label>
                        <select className="view-tables__select" value={params.page_size} onChange={handlePageSizeChange}>
                            <option value={5}>5</option>
                            <option value={10}>10</option>
                            <option value={20}>20</option>
                            <option value={50}>50</option>
                        </select>

                        <button type="button" className="view-tables__button" onClick={handlePrint} style={{ marginLeft: 12 }}>
                            Print Table
                        </button>
                    </div>

                    {/* ✅ Conditionally render search */}
                    {showSearchBar && (
                        <SmartSearchBar
                            tableLayout={tableLayout}
                            customers={customers}
                            data={data}
                            value={smartQuery}
                            onChangeValue={setSmartQuery}
                            onApplyAndFetch={applySmartPatchAndFetch}
                        />
                    )}

                    {/* ✅ Conditionally render filters */}
                    {showFiltersBar && (
                        <FiltersPanel
                            layout={tableLayout}
                            draft={draftFilters}
                            onChange={handleDraftFilterChange}
                            onApply={applyFilters}
                            onClear={clearFilters}
                        />
                    )}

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

                        <div className="print-table-only">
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
                        </div>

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
        </div>
    );
};

export default ViewTables2;