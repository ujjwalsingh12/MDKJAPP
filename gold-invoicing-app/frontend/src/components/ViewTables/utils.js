export const normalize = (v) => (v ?? "").toString().trim();

export const formatFriendlyDate = (dateStr) => {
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

export const stableStringify = (obj) => {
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

export const buildEmptyFilters = (layout) => {
    const f = {};
    for (const c of layout) {
        if (c.type === "number" || c.type === "date") f[c.key] = { min: "", max: "" };
        else f[c.key] = { value: "" };
    }
    return f;
};

export const buildApiParamsFromFilters = (tableLayout, appliedFilters) => {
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

            // Backward compatible exact match when min==max
            if (min && max && min === max) {
                apiParams[col.key] = min;
            } else {
                // Only send range params if you implement them in backend
                if (min) apiParams[`${col.key}_min`] = min;
                if (max) apiParams[`${col.key}_max`] = max;
            }
            continue;
        }

        if (col.type === "date") {
            const min = normalize(f.min);
            const max = normalize(f.max);

            if (min && max && min === max) {
                apiParams[col.key] = min;
            } else {
                // Optional: backend needs to support these too
                if (min) apiParams[`${col.key}_min`] = min;
                if (max) apiParams[`${col.key}_max`] = max;
            }

            // Keep ONLY start_date/end_date (these are “special” and should be handled by backend)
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
export const sanitizeApiParams = (p) => {
    const out = {};
    for (const [k, v] of Object.entries(p || {})) {
        if (v === undefined || v === null || v === "") continue;
        if (k === "signal") continue;
        out[k] = v;
    }
    return out;
};