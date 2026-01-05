import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { fetchAll, check, fetchTableSchema } from "../../api/index";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap/dist/js/bootstrap.bundle.min.js";
import "./ViewTables.css";
import SmartSearchBar from "./components/SmartSearchBar";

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
    const [smartQuery, setSmartQuery] = useState("");
    const [data, setData] = useState([]);
    const [sdata, setsData] = useState([]);
    const [tableLayout, setTableLayout] = useState([]);
    const [schemaReady, setSchemaReady] = useState(false);

    const [selectedRowIndex, setSelectedRowIndex] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [customers, setCustomers] = useState([]);

    // IMPORTANT: stabilize initialParams so it doesn't trigger schema resets on every render
    const initialParamsKey = useMemo(() => stableStringify(initialParams), [initialParams]);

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
    const printFrameRef = useRef(null);

    // customers (for gstin -> name display)
    useEffect(() => {
        const loadCustomers = async () => {
            try {
                const res = await fetchAll("customer_details", { page: 1, page_size: 100 });
                setCustomers(res.data || []);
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
                sort_by: "id",
                sort_order: "desc",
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

                const hasId = layout.some((c) => c.key === "id");
                if (!hasId && layout[0]?.key) {
                    setParams((prev) => ({ ...prev, sort_by: layout[0].key }));
                }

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
    }, [tableName, initialParamsKey]);

    // ------------------- NORMAL FILTER FLOW (debounced) -------------------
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

    const fetchDataWithParams = useCallback(
        async (qp) => {
            if (!schemaReady) return;

            const myReqId = ++reqIdRef.current;
            setLoading(true);
            setError(null);

            try {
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
        },
        [schemaReady, tableName]
    );

    const fetchData = useCallback(async () => {
        const qp = effectiveQuery?.params || {};
        await fetchDataWithParams(qp);
    }, [effectiveQuery, fetchDataWithParams]);

    useEffect(() => {
        if (!schemaReady) return;
        if (!serializedQuery) return;
        fetchData();
    }, [schemaReady, serializedQuery, fetchData]);

    // ------------------- SMART SEARCH: APPLY + FETCH IMMEDIATELY -------------------
    const applySmartPatchAndFetch = useCallback(
        (patch) => {
            if (!schemaReady) return;

            setDraftFilters((prevDraft) => {
                // 1) merge patch into draft
                const nextDraft = { ...prevDraft };
                for (const [k, v] of Object.entries(patch || {})) {
                    if (!nextDraft[k]) continue;
                    nextDraft[k] = { ...nextDraft[k], ...v };
                }

                // 2) keep UI consistent
                setAppliedFilters(nextDraft);
                setParams((p) => ({ ...p, page: 1 }));

                // 3) DIRECT FETCH NOW (no debounce) with computed params
                const nextFilterParams = buildApiParamsFromFilters(tableLayout, nextDraft);
                const qp = sanitizeApiParams({
                    ...params,
                    page: 1,
                    ...nextFilterParams,
                });

                fetchDataWithParams(qp);

                return nextDraft;
            });
        },
        [schemaReady, tableLayout, params, fetchDataWithParams]
    );

    // ------------------- UI handlers -------------------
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
        if (!restored[rowIndex]) return;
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

    // -------- PRINT (unchanged) --------
    const ensurePrintFrame = () => {
        if (printFrameRef.current) return printFrameRef.current;

        const frame = document.createElement("iframe");
        frame.style.position = "fixed";
        frame.style.right = "0";
        frame.style.bottom = "0";
        frame.style.width = "0";
        frame.style.height = "0";
        frame.style.border = "0";
        frame.style.visibility = "hidden";
        document.body.appendChild(frame);

        printFrameRef.current = frame;
        return frame;
    };

    const formatPrintDateTime = () => {
        const d = new Date();
        const datePart = d.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
        const timePart = d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
        return `${datePart}, ${timePart}`;
    };

    const handlePrint = () => {
        const tableEl = document.querySelector(".vt-scope .print-table-only");
        if (!tableEl) {
            alert("Table not found to print.");
            return;
        }

        const subtitle = `${String(tableName || "").toUpperCase()}  •  ${formatPrintDateTime()}`;

        const css = `
      @page { size: A4; margin: 1cm; }
      body { font-family: Arial, sans-serif; margin: 0; padding: 0; color: #000; }
      .print-title { text-align: center; font-size: 18px; font-weight: 800; letter-spacing: 1.2px; text-transform: uppercase;
        border-bottom: 2px solid #000; padding-bottom: 6px; margin-bottom: 6px; }
      .print-subtitle { text-align: center; font-size: 11px; font-weight: 700; margin-bottom: 12px; letter-spacing: 0.3px; }
      table { border-collapse: collapse; width: 100%; border: 1px solid #000; }
      th, td { border: 1px solid #000; padding: 6px 8px; font-size: 10px; vertical-align: top; }
      input, select, textarea { border: none; outline: none; background: transparent; padding: 0; margin: 0; font-size: 10px;
        appearance: none; -webkit-appearance: none; }
      * { box-shadow: none !important; background: transparent !important; }
      table { page-break-inside: auto; }
      tr, td, th { page-break-inside: avoid; page-break-after: auto; }
      .print-footer { position: fixed; left: 0; right: 0; bottom: 0; font-size: 10px; text-align: right; padding: 0.2cm 0; }
    `;

        const clone = tableEl.cloneNode(true);
        clone.querySelectorAll("input").forEach((inp) => inp.setAttribute("value", inp.value ?? ""));

        const table = clone.querySelector("table");
        if (table) {
            const headerCells = Array.from(table.querySelectorAll("thead th"));
            const removeIdx = headerCells
                .map((th, idx) => ({ idx, txt: (th.textContent || "").trim().toLowerCase() }))
                .filter(({ txt }) => txt === "edit" || txt === "cancel")
                .map(({ idx }) => idx)
                .sort((a, b) => b - a);

            removeIdx.forEach((colIndex) => {
                const ths = table.querySelectorAll("thead th");
                if (ths[colIndex]) ths[colIndex].remove();

                table.querySelectorAll("tbody tr").forEach((tr) => {
                    const tds = tr.querySelectorAll("td");
                    if (tds[colIndex]) tds[colIndex].remove();
                });
            });
        }

        const html = `
      <!doctype html>
      <html>
        <head><meta charset="utf-8" /><title>MDKJ JEWELLERS</title><style>${css}</style></head>
        <body>
          <div class="print-title">MDKJ JEWELLERS</div>
          <div class="print-subtitle">${subtitle}</div>
          ${clone.outerHTML}
          <div class="print-footer" id="printFooter"></div>
          <script>
            (function(){ var footer = document.getElementById('printFooter'); if(!footer) return;
              footer.textContent = "Printed from MDKJ System"; })();
          </script>
        </body>
      </html>
    `;

        const frame = ensurePrintFrame();
        const win = frame.contentWindow;
        const doc = win.document;
        doc.open();
        doc.write(html);
        doc.close();
        win.focus();
        setTimeout(() => win.print(), 50);
    };

    useEffect(() => {
        return () => {
            if (printFrameRef.current) {
                try {
                    document.body.removeChild(printFrameRef.current);
                } catch { }
                printFrameRef.current = null;
            }
        };
    }, []);

    return (
        <div className="vt-scope">
            <div className="view-tables">
                <h3 className="view-tables__title">Viewing Table: {tableName}</h3>

                {error && <div className="view-tables__alert view-tables__alert--error">{error}</div>}

                <div className="view-tables__print-area">
                    <div className="view-tables__print-header">MDKJ JEWELLERS</div>

                    <SmartSearchBar
                        tableLayout={tableLayout}
                        customers={customers}
                        data={data}
                        value={smartQuery}
                        onChangeValue={setSmartQuery}
                        onApplyAndFetch={applySmartPatchAndFetch}
                    />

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

                            <button type="button" className="view-tables__button" onClick={handlePrint} style={{ marginLeft: 12 }}>
                                Print Table
                            </button>
                        </div>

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

export default ViewTables;