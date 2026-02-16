import React from "react";
import DataRow from "./DataRow";

const DataTable = React.memo(function DataTable({
    data,
    handleCellChange,
    handleEditClick,
    handleSaveClick,
    handleCancelClick,
    selectedRowIndex,
    handleRowHover,
    handleSort,
    tableLayout,
    params,
    customers,
}) {
    return (
        <table className="view-tables__table">
            <thead className="view-tables">
                <tr className="view-tables__header-row">
                    <th className="view-tables__header-cell">ID</th>

                    {tableLayout.map((column) => (
                        <th
                            key={column.key}
                            className="view-tables__header-cell view-tables__header-cell--sortable"
                            onClick={() => handleSort(column.key)}
                            style={{ cursor: "pointer" }}
                        >
                            {column.label}{" "}
                            {params.sort_by === column.key
                                ? params.sort_order === "asc"
                                    ? "↑"
                                    : "↓"
                                : ""}
                        </th>
                    ))}

                    <th className="view-tables__header-cell view-tables__no-print">Edit</th>
                    <th className="view-tables__header-cell view-tables__no-print">Cancel</th>
                </tr>
            </thead>

            <tbody className="view-tables__body">
                {data.map((row, rowIndex) => (
                    <DataRow
                        key={rowIndex}
                        row={row}
                        rowIndex={rowIndex}
                        handleCellChange={handleCellChange}
                        handleEditClick={handleEditClick}
                        handleSaveClick={handleSaveClick}
                        handleCancelClick={handleCancelClick}
                        selectedRowIndex={selectedRowIndex}
                        handleRowHover={handleRowHover}
                        tableLayout={tableLayout}
                        customers={customers}
                    />
                ))}
            </tbody>
        </table>
    );
});

export default DataTable;