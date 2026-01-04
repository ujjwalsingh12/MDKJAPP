import React from "react";
import { formatFriendlyDate } from "../utils";
import { getCustomerNameByGSTIN } from "../../common/utils.js";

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
            className={`view-tables__row ${selectedRowIndex === rowIndex ? "view-tables__row--active" : ""}`}
            onMouseEnter={() => handleRowHover(rowIndex)}
        >
            <td></td>

            {tableLayout.map((column) => (
                <td key={column.key} className="view-tables__cell">
                    {row.isEditing && column.editable ? (
                        <input
                            type={column.type === "number" ? "number" : column.type === "date" ? "date" : "text"}
                            className="view-tables__input"
                            value={row[column.key] || ""}
                            onChange={(e) => handleCellChange(rowIndex, column.key, e.target.value)}
                        />
                    ) : column.type === "date" ? (
                        formatFriendlyDate(row[column.key])
                    ) : column.key === "gstin" ? (
                        getCustomerNameByGSTIN(customers, row[column.key])
                    ) : column.key === "amount" ? (
                        new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(row[column.key] || 0)
                    ) : (
                        row[column.key]
                    )}
                </td>
            ))}

            <td className="view-tables__cell">
                <button
                    className={`view-tables__button ${row.isEditing ? "view-tables__button--save" : "view-tables__button--edit"}`}
                    onClick={() => (row.isEditing ? handleSaveClick(rowIndex) : handleEditClick(rowIndex))}
                >
                    {row.isEditing ? "Save" : "Edit"}
                </button>
            </td>

            <td className="view-tables__cell">
                {row.isEditing && (
                    <button className="view-tables__button view-tables__button--cancel" onClick={() => handleCancelClick(rowIndex)}>
                        Cancel
                    </button>
                )}
            </td>
        </tr>
    );
});

export default DataRow;