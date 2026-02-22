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
    if (!data.length) {
        return <div className="vt__empty">No records found.</div>;
    }

    return (
        <table className="vt__table">
            <thead>
                <tr>
                    <th className="vt__th">ID</th>
                    {tableLayout.map((col) => (
                        <th
                            key={col.key}
                            className="vt__th vt__th--sort"
                            onClick={() => handleSort(col.key)}
                        >
                            {col.label}
                            {params.sort_by === col.key && (
                                <span style={{ marginLeft: 4, opacity: 0.6 }}>
                                    {params.sort_order === "asc" ? "↑" : "↓"}
                                </span>
                            )}
                        </th>
                    ))}
                    <th className="vt__th vt__th--action vt__no-print">Actions</th>
                </tr>
            </thead>
            <tbody>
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
