import { useCallback } from "react";

export const useRowEditing = ({
    tableName,
    data,
    setData,
    sdata,
    setSdata,
    fetchData,
    setError,
    checkFn,
}) => {
    const handleCellChange = useCallback(
        (rowIndex, columnKey, value) => {
            setData((prev) => {
                const next = [...prev];
                next[rowIndex] = { ...next[rowIndex], [columnKey]: value };
                return next;
            });
        },
        [setData]
    );

    const handleEditClick = useCallback(
        (rowIndex) => {
            setData((prev) => {
                const next = [...prev];
                next[rowIndex] = { ...next[rowIndex], isEditing: true };
                return next;
            });
            setSdata(JSON.parse(JSON.stringify(data))); // snapshot
        },
        [setData, setSdata, data]
    );

    const handleCancelClick = useCallback(
        (rowIndex) => {
            const restored = JSON.parse(JSON.stringify(sdata));
            if (!restored[rowIndex]) return;
            restored[rowIndex].isEditing = false;
            setData(restored);
        },
        [sdata, setData]
    );

    const handleSaveClick = useCallback(
        async (rowIndex) => {
            const cleanRowData = { ...data[rowIndex] };
            delete cleanRowData.isEditing;

            try {
                await checkFn(tableName, cleanRowData);
                alert("Record updated successfully");
                await fetchData();
            } catch (error) {
                setError(error.message || "Failed to update record. Please try again.");
            }
        },
        [checkFn, tableName, data, fetchData, setError]
    );

    return {
        handleCellChange,
        handleEditClick,
        handleCancelClick,
        handleSaveClick,
    };
};