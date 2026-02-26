import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchAll } from "../../../api/index";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import {
    buildApiParamsFromFilters,
    sanitizeApiParams,
    stableStringify,
} from "../utils";

const DEFAULT_PARAMS = {
    page: 1,
    page_size: 10,
    sort_by: "id",
    sort_order: "desc",
};

export const useTableData = ({
    tableName,
    initialParams,
    schemaReady,
    tableLayout,
    appliedFilters,
    setAppliedFilters,
    setDraftFilters,
}) => {
    const [params, setParams] = useState({
        ...DEFAULT_PARAMS,
        ...initialParams,
    });

    const [data, setData] = useState([]);
    const [sdata, setSdata] = useState([]);

    const [selectedRowIndex, setSelectedRowIndex] = useState(null);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const reqIdRef = useRef(0);

    // Reset params + data when table/schema is re-initialized
    useEffect(() => {
        if (!schemaReady) return;

        setData([]);
        setSdata([]);
        setSelectedRowIndex(null);
        setParams({
            ...DEFAULT_PARAMS,
            ...initialParams,
        });

        // Ensure sort_by is valid when schema has no "id"
        const hasId = tableLayout.some((c) => c.key === "id");
        if (!hasId && tableLayout[0]?.key) {
            setParams((prev) => ({ ...prev, sort_by: tableLayout[0].key }));
        }
    }, [schemaReady, tableName, stableStringify(initialParams), tableLayout]);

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
                    setSdata(JSON.parse(JSON.stringify(response.data)));
                } else {
                    setData([]);
                    setSdata([]);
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
                const nextDraft = { ...prevDraft };

                for (const [k, v] of Object.entries(patch || {})) {
                    if (!nextDraft[k]) continue;
                    nextDraft[k] = { ...nextDraft[k], ...v };
                }

                setAppliedFilters(nextDraft);
                setParams((p) => ({ ...p, page: 1 }));

                const nextFilterParams = buildApiParamsFromFilters(
                    tableLayout,
                    nextDraft
                );

                const qp = sanitizeApiParams({
                    ...params,
                    page: 1,
                    ...nextFilterParams,
                });

                fetchDataWithParams(qp);

                return nextDraft;
            });
        },
        [
            schemaReady,
            tableLayout,
            params,
            fetchDataWithParams,
            setAppliedFilters,
            setDraftFilters,
        ]
    );

    return {
        params,
        setParams,
        data,
        setData,
        sdata,
        setSdata,
        selectedRowIndex,
        setSelectedRowIndex,
        loading,
        error,
        setDataError: setError,
        fetchData,
        fetchDataWithParams,
        applySmartPatchAndFetch,
    };
};
