import React, { useMemo, useState, useCallback } from "react";
import { updateRecord } from "../../api/index";
import "./ViewTables.css";

import DataTable from "./components/DataTable";
import { stableStringify } from "./utils";

import { useCustomers } from "./hooks/useCustomers";
import { useTableSchema } from "./hooks/useTableSchema";
import { useTableData } from "./hooks/useTableData";
import { useRowEditing } from "./hooks/useRowEditing";
import { useTablePrint } from "./hooks/useTablePrint";

const toYMD = (d) => {
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${d.getFullYear()}-${mm}-${dd}`;
};

const PRESETS = [
    { key: "today",     label: "Today" },
    { key: "week",      label: "7 days" },
    { key: "month",     label: "This month" },
    { key: "prevmonth", label: "Last month" },
    { key: "year",      label: "This year" },
];

const getPresetRange = (preset) => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (preset === "today")     return { from: toYMD(today), to: toYMD(today) };
    if (preset === "week")      { const s = new Date(today); s.setDate(today.getDate() - 6); return { from: toYMD(s), to: toYMD(today) }; }
    if (preset === "month")     return { from: toYMD(new Date(today.getFullYear(), today.getMonth(), 1)), to: toYMD(new Date(today.getFullYear(), today.getMonth() + 1, 0)) };
    if (preset === "prevmonth") return { from: toYMD(new Date(today.getFullYear(), today.getMonth() - 1, 1)), to: toYMD(new Date(today.getFullYear(), today.getMonth(), 0)) };
    if (preset === "year")      return { from: `${today.getFullYear()}-01-01`, to: `${today.getFullYear()}-12-31` };
    return { from: "", to: "" };
};

const ViewTables = ({ tableName, initialParams = {} }) => {
    const [searchQuery, setSearchQuery] = useState("");
    const [dateFrom, setDateFrom] = useState("");
    const [dateTo, setDateTo] = useState("");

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
        tableName, data, setData, sdata, setSdata, fetchData,
        setError: setDataError, checkFn: updateRecord,
    });

    const { handlePrint } = useTablePrint({ tableName });

    const error = schemaError || dataError;

    // ── Sort ──────────────────────────────────────────────────────────────────
    const handleSort = useCallback((column) => {
        setParams((prev) => ({
            ...prev,
            sort_by: column,
            sort_order: prev.sort_by === column && prev.sort_order === "asc" ? "desc" : "asc",
            page: 1,
        }));
    }, [setParams]);

    // ── Pagination ────────────────────────────────────────────────────────────
    const handlePageChange = useCallback(
        (newPage) => setParams((prev) => ({ ...prev, page: Math.max(1, newPage) })),
        [setParams]
    );

    const handlePageSizeChange = useCallback((e) => {
        setParams((prev) => ({ ...prev, page_size: parseInt(e.target.value, 10) || 10, page: 1 }));
    }, [setParams]);

    const handleRowHover = useCallback((i) => setSelectedRowIndex(i), [setSelectedRowIndex]);

    // ── Date filter ───────────────────────────────────────────────────────────
    const setDateParams = useCallback((from, to) => {
        setParams((prev) => {
            const next = { ...prev, page: 1 };
            if (from) next.start_date = from; else delete next.start_date;
            if (to)   next.end_date   = to;   else delete next.end_date;
            return next;
        });
    }, [setParams]);

    const handleDateFrom = (val) => { setDateFrom(val); setDateParams(val, dateTo); };
    const handleDateTo   = (val) => { setDateTo(val);   setDateParams(dateFrom, val); };

    const applyPreset = useCallback((preset) => {
        const { from, to } = getPresetRange(preset);
        setDateFrom(from);
        setDateTo(to);
        setDateParams(from, to);
    }, [setDateParams]);

    const clearDates = useCallback(() => {
        setDateFrom("");
        setDateTo("");
        setDateParams("", "");
    }, [setDateParams]);

    // ── Client-side search (filters displayData only) ─────────────────────────
    const displayData = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return data;
        return data.filter((row) =>
            tableLayout.some((col) => {
                const v = row[col.key];
                return v != null && String(v).toLowerCase().includes(q);
            })
        );
    }, [data, searchQuery, tableLayout]);

    const hasDated = useMemo(
        () => tableLayout.some((c) => c.key === "dated" || c.key === "date"),
        [tableLayout]
    );

    const isFiltered = dateFrom || dateTo;

    return (
        <div className="vt-scope vt">

            {/* ── Toolbar ── */}
            <div className="vt__toolbar">

                {hasDated && (
                    <div className="vt__date-group">
                        <span className="vt__label">Date</span>
                        <input
                            type="date"
                            className="vt__date-input"
                            value={dateFrom}
                            onChange={(e) => handleDateFrom(e.target.value)}
                        />
                        <span className="vt__date-sep">–</span>
                        <input
                            type="date"
                            className="vt__date-input"
                            value={dateTo}
                            onChange={(e) => handleDateTo(e.target.value)}
                        />
                        <div className="vt__presets">
                            {PRESETS.map((p) => (
                                <button
                                    key={p.key}
                                    type="button"
                                    className="vt__preset"
                                    onClick={() => applyPreset(p.key)}
                                >
                                    {p.label}
                                </button>
                            ))}
                            {isFiltered && (
                                <button type="button" className="vt__preset vt__preset--clear" onClick={clearDates}>
                                    ✕ Clear
                                </button>
                            )}
                        </div>
                    </div>
                )}

                <div className="vt__bottom-row">
                    <div className="vt__search-wrap">
                        <span className="vt__search-icon">⌕</span>
                        <input
                            type="text"
                            className="vt__search"
                            placeholder={`Search in ${data.length} rows…`}
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                        {searchQuery && (
                            <button className="vt__search-clear" onClick={() => setSearchQuery("")}>✕</button>
                        )}
                    </div>

                    <div className="vt__controls">
                        <label className="vt__label">Rows</label>
                        <select className="vt__select" value={params.page_size} onChange={handlePageSizeChange}>
                            {[5, 10, 20, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
                        </select>
                        <button type="button" className="vt__btn" onClick={handlePrint} title="Print table">
                            Print
                        </button>
                    </div>
                </div>
            </div>

            {error && <div className="vt__error">{error}</div>}

            {/* ── Table ── */}
            <div className="vt__table-wrap" style={{ position: "relative" }}>
                {loading && (
                    <div className="vt__loading-overlay">
                        <div className="vt__spinner" />
                    </div>
                )}

                <div className="print-table-only">
                    <DataTable
                        data={displayData}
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
            </div>

            {/* ── Pagination ── */}
            <div className="vt__pagination">
                <button
                    className="vt__btn"
                    onClick={() => handlePageChange(params.page - 1)}
                    disabled={params.page === 1}
                >
                    ← Prev
                </button>
                <span className="vt__page-info">Page {params.page}</span>
                {displayData.length < data.length && (
                    <span className="vt__badge">{displayData.length} / {data.length}</span>
                )}
                <button
                    className="vt__btn"
                    onClick={() => handlePageChange(params.page + 1)}
                    disabled={data.length < params.page_size}
                >
                    Next →
                </button>
            </div>
        </div>
    );
};

export default ViewTables;
