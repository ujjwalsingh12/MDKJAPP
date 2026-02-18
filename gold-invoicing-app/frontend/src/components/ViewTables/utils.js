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

// -------------------- SMART SYNTAX (UI stays identical) --------------------
// TEXT in {value} input supports:
//  "abc"     -> legacy exact match (keeps current behavior)
//  "~abc"    -> contains  (optional, backend)
//  "^abc"    -> starts_with (optional)
//  "abc$"    -> ends_with (optional)
//  "!abc"    -> not_contains (optional)
//  "null"    -> is_null (optional)
//  "!null"   -> not_null (optional)
//
// NUMBER/DATE in {min}/{max} supports (in min box):
//  "10..20"          -> range (maps to _min/_max)
//  ">=10" "<=20"     -> maps to _min/_max
//  ">10" "<20"       -> maps to __gt/__lt (optional backend)
//  "=10" "!=10"      -> maps to exact / __neq (optional for !=)
// DATE presets typed into min box:
//  "today" "yesterday" "last7" "last30" "thismonth" "lastmonth"
// --------------------------------------------------------------------------

const toYMD = (d) => {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
};

const datePresetToRange = (raw) => {
    const p = normalize(raw).toLowerCase();
    if (!p) return null;

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    if (p === "today") return { min: toYMD(today), max: toYMD(today) };
    if (p === "yesterday") {
        const y = new Date(today);
        y.setDate(today.getDate() - 1);
        return { min: toYMD(y), max: toYMD(y) };
    }
    if (p === "last7" || p === "last_7" || p === "last7days" || p === "last_7_days") {
        const s = new Date(today);
        s.setDate(today.getDate() - 6);
        return { min: toYMD(s), max: toYMD(today) };
    }
    if (p === "last30" || p === "last_30" || p === "last30days" || p === "last_30_days") {
        const s = new Date(today);
        s.setDate(today.getDate() - 29);
        return { min: toYMD(s), max: toYMD(today) };
    }
    if (p === "thismonth" || p === "this_month") {
        const s = new Date(today.getFullYear(), today.getMonth(), 1);
        const e = new Date(today.getFullYear(), today.getMonth() + 1, 0);
        return { min: toYMD(s), max: toYMD(e) };
    }
    if (p === "lastmonth" || p === "last_month") {
        const s = new Date(today.getFullYear(), today.getMonth() - 1, 1);
        const e = new Date(today.getFullYear(), today.getMonth(), 0);
        return { min: toYMD(s), max: toYMD(e) };
    }

    return null;
};

const parseRangeOrOp = (raw) => {
    // supports: "10..20", ">=10", "<=20", ">10", "<20", "=10", "!=10"
    const s = normalize(raw);
    if (!s) return null;

    const mRange = s.match(/^(.+)\.\.(.+)$/);
    if (mRange) return { kind: "between", a: normalize(mRange[1]), b: normalize(mRange[2]) };

    const mOp = s.match(/^(>=|<=|!=|=|>|<)\s*(.+)$/);
    if (mOp) return { kind: "op", op: mOp[1], v: normalize(mOp[2]) };

    return null;
};

const parseTextSmart = (raw) => {
    const s = normalize(raw);
    if (!s) return null;

    const low = s.toLowerCase();
    if (low === "null") return { kind: "null", neg: false };
    if (low === "!null" || low === "notnull" || low === "not_null") return { kind: "null", neg: true };

    if (s.startsWith("~")) return { kind: "contains", v: normalize(s.slice(1)) };
    if (s.startsWith("^")) return { kind: "starts_with", v: normalize(s.slice(1)) };
    if (s.endsWith("$") && s.length > 1) return { kind: "ends_with", v: normalize(s.slice(0, -1)) };
    if (s.startsWith("!")) return { kind: "not_contains", v: normalize(s.slice(1)) };

    // IMPORTANT: default stays EXACT MATCH to remain backward compatible
    return { kind: "eq", v: s };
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

        // ---------------- NUMBER ----------------
        if (col.type === "number") {
            const minRaw = normalize(f.min);
            const maxRaw = normalize(f.max);

            // Smart syntax in min box (does NOT break old usage)
            const parsed = parseRangeOrOp(minRaw);

            if (parsed?.kind === "between") {
                const a = parsed.a;
                const b = parsed.b;

                if (a && b && a === b) apiParams[col.key] = a; // legacy exact
                else {
                    if (a) apiParams[`${col.key}_min`] = a; // legacy range
                    if (b) apiParams[`${col.key}_max`] = b;
                }
                continue;
            }

            if (parsed?.kind === "op") {
                const { op, v } = parsed;
                if (!v) continue;

                if (op === "=") apiParams[col.key] = v; // legacy exact
                else if (op === ">=") apiParams[`${col.key}_min`] = v; // legacy range
                else if (op === "<=") apiParams[`${col.key}_max`] = v;
                else if (op === "!=") apiParams[`${col.key}__neq`] = v; // optional backend
                else if (op === ">") apiParams[`${col.key}__gt`] = v;    // optional backend
                else if (op === "<") apiParams[`${col.key}__lt`] = v;    // optional backend

                continue;
            }

            // Legacy behavior (min/max boxes)
            const min = minRaw;
            const max = maxRaw;

            if (min && max && min === max) {
                apiParams[col.key] = min;
            } else {
                if (min) apiParams[`${col.key}_min`] = min;
                if (max) apiParams[`${col.key}_max`] = max;
            }
            continue;
        }

        // ---------------- DATE ----------------
        if (col.type === "date") {
            let minRaw = normalize(f.min);
            let maxRaw = normalize(f.max);

            // Presets typed into min box
            const presetRange = datePresetToRange(minRaw);
            if (presetRange) {
                minRaw = presetRange.min;
                // if user already typed max, keep it; else use preset max
                maxRaw = normalize(maxRaw) || presetRange.max;
            }

            // Smart operators in min box
            const parsed = parseRangeOrOp(minRaw);

            if (parsed?.kind === "between") {
                const a = parsed.a;
                const b = parsed.b;

                if (a && b && a === b) apiParams[col.key] = a;
                else {
                    if (a) apiParams[`${col.key}_min`] = a;
                    if (b) apiParams[`${col.key}_max`] = b;
                }

                if (col.key === chosenRangeKey) {
                    if (a) apiParams.start_date = a;
                    if (b) apiParams.end_date = b;
                }
                continue;
            }

            if (parsed?.kind === "op") {
                const { op, v } = parsed;
                if (!v) continue;

                if (op === "=") {
                    apiParams[col.key] = v; // legacy exact
                    if (col.key === chosenRangeKey) {
                        apiParams.start_date = v;
                        apiParams.end_date = v;
                    }
                } else if (op === ">=") {
                    apiParams[`${col.key}_min`] = v;
                    if (col.key === chosenRangeKey) apiParams.start_date = v;
                } else if (op === "<=") {
                    apiParams[`${col.key}_max`] = v;
                    if (col.key === chosenRangeKey) apiParams.end_date = v;
                } else if (op === "!=") {
                    apiParams[`${col.key}__neq`] = v; // optional backend
                } else if (op === ">") {
                    apiParams[`${col.key}__after`] = v; // optional backend
                    if (col.key === chosenRangeKey) apiParams.start_date = v;
                } else if (op === "<") {
                    apiParams[`${col.key}__before`] = v; // optional backend
                    if (col.key === chosenRangeKey) apiParams.end_date = v;
                }

                continue;
            }

            // Legacy min/max behavior
            const min = minRaw;
            const max = maxRaw;

            if (min && max && min === max) {
                apiParams[col.key] = min;
            } else {
                if (min) apiParams[`${col.key}_min`] = min;
                if (max) apiParams[`${col.key}_max`] = max;
            }

            if (col.key === chosenRangeKey) {
                if (min) apiParams.start_date = min;
                if (max) apiParams.end_date = max;
            }
            continue;
        }

        // ---------------- TEXT ----------------
        const valRaw = normalize(f.value);
        if (!valRaw) continue;

        const smart = parseTextSmart(valRaw);
        if (!smart) continue;

        if (smart.kind === "null") {
            apiParams[`${col.key}__${smart.neg ? "not_null" : "is_null"}`] = "1"; // optional backend
            continue;
        }

        // Backward-compatible exact match as default
        if (smart.kind === "eq") {
            apiParams[col.key] = smart.v;
            continue;
        }

        // Optional backend support (won't break if ignored)
        if (smart.kind === "contains") apiParams[`${col.key}__contains`] = smart.v;
        if (smart.kind === "starts_with") apiParams[`${col.key}__starts_with`] = smart.v;
        if (smart.kind === "ends_with") apiParams[`${col.key}__ends_with`] = smart.v;
        if (smart.kind === "not_contains") apiParams[`${col.key}__not_contains`] = smart.v;
    }

    return apiParams;
};

export const getCustomerNameByGSTIN = (customers, gstin) => {
    const customer = customers.find(c => c.gstin === gstin);
    return customer?.name || null;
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