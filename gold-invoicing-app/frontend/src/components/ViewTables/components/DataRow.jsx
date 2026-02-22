import React from "react";
import { formatFriendlyDate, getCustomerNameByGSTIN } from "../utils";

const INR = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
const NUM = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 3, maximumFractionDigits: 3 });

const CURRENCY_KEYS = new Set(["amount", "rate", "cgst", "sgst", "igst", "grand_total", "cgst_amount", "sgst_amount", "igst_amount", "hallmarking"]);
const WEIGHT_KEYS   = new Set(["wt", "weight"]);

const formatCell = (col, row, customers) => {
    const v = row[col.key];

    if (v === null || v === undefined) return "—";

    if (col.type === "date") return formatFriendlyDate(v);

    if (col.key === "gstin") {
        const name = getCustomerNameByGSTIN(customers, v);
        return name ? `${name} (${v})` : v;
    }

    if (typeof v === "boolean") return v ? "Yes" : "No";

    if (col.type === "number") {
        const n = parseFloat(v);
        if (isNaN(n)) return v;
        if (CURRENCY_KEYS.has(col.key)) return INR.format(n);
        if (WEIGHT_KEYS.has(col.key))   return NUM.format(n);
        return n.toLocaleString("en-IN");
    }

    return v;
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
            className={`vt__tr ${selectedRowIndex === rowIndex ? "vt__tr--active" : ""}`}
            onMouseEnter={() => handleRowHover(rowIndex)}
        >
            <td className="vt__td vt__td--id">{row.id ?? ""}</td>

            {tableLayout.map((col) => (
                <td key={col.key} className="vt__td">
                    {row.isEditing && col.editable ? (
                        <input
                            type={col.type === "number" ? "number" : col.type === "date" ? "date" : "text"}
                            className="vt__td-input"
                            value={row[col.key] ?? ""}
                            onChange={(e) => handleCellChange(rowIndex, col.key, e.target.value)}
                        />
                    ) : (
                        formatCell(col, row, customers)
                    )}
                </td>
            ))}

            <td className="vt__td vt__no-print">
                <div className="vt__row-actions">
                    <button
                        className={row.isEditing ? "vt__btn-save" : "vt__btn-edit"}
                        onClick={() => row.isEditing ? handleSaveClick(rowIndex) : handleEditClick(rowIndex)}
                    >
                        {row.isEditing ? "Save" : "Edit"}
                    </button>
                    {row.isEditing && (
                        <button className="vt__btn-cancel" onClick={() => handleCancelClick(rowIndex)}>
                            Cancel
                        </button>
                    )}
                </div>
            </td>
        </tr>
    );
});

export default DataRow;
