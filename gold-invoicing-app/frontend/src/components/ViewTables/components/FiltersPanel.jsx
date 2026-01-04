import React from "react";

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

export default FiltersPanel;