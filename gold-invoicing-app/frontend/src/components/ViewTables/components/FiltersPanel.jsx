import React, { useCallback, useMemo } from "react";

const MONTHS = [
    { value: "", label: "MM" },
    { value: "01", label: "Jan" },
    { value: "02", label: "Feb" },
    { value: "03", label: "Mar" },
    { value: "04", label: "Apr" },
    { value: "05", label: "May" },
    { value: "06", label: "Jun" },
    { value: "07", label: "Jul" },
    { value: "08", label: "Aug" },
    { value: "09", label: "Sep" },
    { value: "10", label: "Oct" },
    { value: "11", label: "Nov" },
    { value: "12", label: "Dec" },
];

function pad2(n) {
    const s = String(n ?? "");
    if (!s) return "";
    return s.length === 1 ? `0${s}` : s;
}

function buildDateString(parts) {
    const y = (parts?.year ?? "").trim();
    const m = (parts?.month ?? "").trim();
    const d = (parts?.day ?? "").trim();

    // only build a valid YYYY-MM-DD if all present
    if (!y || !m || !d) return "";
    return `${y}-${pad2(m)}-${pad2(d)}`;
}

function daysInMonth(year, month) {
    const y = Number(year);
    const m = Number(month);
    if (!y || !m) return 31;
    return new Date(y, m, 0).getDate(); // month is 1-based here
}

function RangePartsPicker({ valueParts, onChangeParts, yearRange }) {
    const year = valueParts?.year ?? "";
    const month = valueParts?.month ?? "";
    const day = valueParts?.day ?? "";

    const maxDays = useMemo(() => daysInMonth(year, month), [year, month]);

    const years = useMemo(() => {
        const { start, end } = yearRange;
        const arr = [{ value: "", label: "YYYY" }];
        for (let y = end; y >= start; y--) arr.push({ value: String(y), label: String(y) });
        return arr;
    }, [yearRange]);

    const days = useMemo(() => {
        const arr = [{ value: "", label: "DD" }];
        for (let d = 1; d <= maxDays; d++) arr.push({ value: pad2(d), label: pad2(d) });
        return arr;
    }, [maxDays]);

    const handle = useCallback(
        (key) => (e) => {
            const next = { ...(valueParts || {}), [key]: e.target.value };
            // if month changed and day becomes invalid, clear day
            if (key === "month" || key === "year") {
                const newMax = daysInMonth(next.year, next.month);
                if (Number(next.day) > newMax) next.day = "";
            }
            onChangeParts(next);
        },
        [valueParts, onChangeParts]
    );

    return (
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <select className="view-tables__input" value={year} onChange={handle("year")}>
                {years.map((y) => (
                    <option key={y.value || "y-empty"} value={y.value}>
                        {y.label}
                    </option>
                ))}
            </select>

            <select className="view-tables__input" value={month} onChange={handle("month")}>
                {MONTHS.map((m) => (
                    <option key={m.value || "m-empty"} value={m.value}>
                        {m.label}
                    </option>
                ))}
            </select>

            <select className="view-tables__input" value={day} onChange={handle("day")}>
                {days.map((d) => (
                    <option key={d.value || "d-empty"} value={d.value}>
                        {d.label}
                    </option>
                ))}
            </select>
        </div>
    );
}

function TextFilterCell({ filter, onChange }) {
    const mode = filter?.mode ?? "exact";
    const value = filter?.value ?? "";

    return (
        <div style={{ display: "flex", gap: 6 }}>
            <select
                className="view-tables__input"
                value={mode}
                onChange={(e) => onChange({ ...filter, mode: e.target.value })}
                style={{ maxWidth: 130 }}
            >
                <option value="exact">Exact</option>
                <option value="contains">Contains</option>
                <option value="startsWith">Starts</option>
                <option value="endsWith">Ends</option>
            </select>

            <input
                className="view-tables__input"
                type="text"
                placeholder="type..."
                value={value}
                onChange={(e) => onChange({ ...filter, value: e.target.value })}
            />
        </div>
    );
}

function NumberRangeCell({ filter, onChange }) {
    const min = filter?.min ?? "";
    const max = filter?.max ?? "";
    const inclusive = filter?.inclusive ?? true;

    return (
        <div style={{ display: "grid", gap: 6 }}>
            <div style={{ display: "flex", gap: 6 }}>
                <input
                    className="view-tables__input"
                    type="number"
                    placeholder="min"
                    value={min}
                    onChange={(e) => onChange({ ...filter, min: e.target.value })}
                />
                <input
                    className="view-tables__input"
                    type="number"
                    placeholder="max"
                    value={max}
                    onChange={(e) => onChange({ ...filter, max: e.target.value })}
                />
            </div>

            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12, opacity: 0.85 }}>
                <input
                    type="checkbox"
                    checked={!!inclusive}
                    onChange={(e) => onChange({ ...filter, inclusive: e.target.checked })}
                />
                Inclusive bounds
            </label>
        </div>
    );
}

function DateRangeCell({ filter, onChange, yearRange }) {
    const fromParts = filter?.fromParts ?? { year: "", month: "", day: "" };
    const toParts = filter?.toParts ?? { year: "", month: "", day: "" };

    const from = filter?.from ?? "";
    const to = filter?.to ?? "";

    const setFromParts = useCallback(
        (nextParts) => {
            const nextFrom = buildDateString(nextParts);
            onChange({ ...filter, fromParts: nextParts, from: nextFrom });
        },
        [filter, onChange]
    );

    const setToParts = useCallback(
        (nextParts) => {
            const nextTo = buildDateString(nextParts);
            onChange({ ...filter, toParts: nextParts, to: nextTo });
        },
        [filter, onChange]
    );

    const applyPreset = useCallback(
        (preset) => {
            const now = new Date();
            const y = String(now.getFullYear());
            const m = pad2(now.getMonth() + 1);

            const toDate = new Date(now.getFullYear(), now.getMonth() + 1, 0);
            const lastDay = pad2(toDate.getDate());

            if (preset === "thisMonth") {
                const nextFromParts = { year: y, month: m, day: "01" };
                const nextToParts = { year: y, month: m, day: lastDay };
                onChange({
                    ...filter,
                    fromParts: nextFromParts,
                    toParts: nextToParts,
                    from: buildDateString(nextFromParts),
                    to: buildDateString(nextToParts),
                });
            }

            if (preset === "thisYear") {
                const nextFromParts = { year: y, month: "01", day: "01" };
                const nextToParts = { year: y, month: "12", day: "31" };
                onChange({
                    ...filter,
                    fromParts: nextFromParts,
                    toParts: nextToParts,
                    from: buildDateString(nextFromParts),
                    to: buildDateString(nextToParts),
                });
            }
        },
        [filter, onChange]
    );

    return (
        <div style={{ display: "grid", gap: 8 }}>
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                <span style={{ fontSize: 12, opacity: 0.85, minWidth: 34 }}>From</span>
                <RangePartsPicker valueParts={fromParts} onChangeParts={setFromParts} yearRange={yearRange} />

                <span style={{ fontSize: 12, opacity: 0.85, minWidth: 22 }}>To</span>
                <RangePartsPicker valueParts={toParts} onChangeParts={setToParts} yearRange={yearRange} />
            </div>

            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <button type="button" className="view-tables__button" onClick={() => applyPreset("thisMonth")}>
                    This month
                </button>
                <button type="button" className="view-tables__button" onClick={() => applyPreset("thisYear")}>
                    This year
                </button>

                {/* optional: show normalized values for debugging / clarity */}
                {(from || to) && (
                    <span style={{ fontSize: 12, opacity: 0.8 }}>
                        {from ? `from ${from}` : ""} {to ? `to ${to}` : ""}
                    </span>
                )}
            </div>
        </div>
    );
}

const FiltersPanel = React.memo(function FiltersPanel({
    layout,
    draft,
    onChange,
    onApply,
    onClear,
    yearRange, // optional override
}) {
    if (!layout?.length) return null;

    // default: last 25 years up to next year
    const computedYearRange = useMemo(() => {
        if (yearRange?.start && yearRange?.end) return yearRange;
        const now = new Date();
        const end = now.getFullYear() + 1;
        const start = end - 25;
        return { start, end };
    }, [yearRange]);

    const updateFilter = useCallback(
        (colKey, nextFilter) => {
            onChange(colKey, nextFilter);
        },
        [onChange]
    );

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
                                            <NumberRangeCell filter={f} onChange={(next) => updateFilter(col.key, next)} />
                                        </td>
                                    );
                                }

                                if (col.type === "date") {
                                    return (
                                        <td key={col.key} className="view-tables__cell">
                                            <DateRangeCell
                                                filter={f}
                                                yearRange={computedYearRange}
                                                onChange={(next) => updateFilter(col.key, next)}
                                            />
                                        </td>
                                    );
                                }

                                return (
                                    <td key={col.key} className="view-tables__cell">
                                        <TextFilterCell filter={f} onChange={(next) => updateFilter(col.key, next)} />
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

export default FiltersPanel;