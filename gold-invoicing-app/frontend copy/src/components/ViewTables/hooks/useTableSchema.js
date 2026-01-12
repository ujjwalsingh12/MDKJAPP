import { useEffect, useMemo, useState } from "react";
import { fetchTableSchema } from "../../../api/index";
import { buildEmptyFilters } from "../utils";

export const useTableSchema = ({ tableName, initialParamsKey }) => {
    const [tableLayout, setTableLayout] = useState([]);
    const [schemaReady, setSchemaReady] = useState(false);
    const [error, setError] = useState(null);

    const [draftFilters, setDraftFilters] = useState({});
    const [appliedFilters, setAppliedFilters] = useState({});

    useEffect(() => {
        let alive = true;

        const run = async () => {
            setSchemaReady(false);
            setError(null);

            try {
                const response = await fetchTableSchema(tableName);
                if (!alive) return;

                const schema = response.data.schema || [];

                const layout = schema.map((column) => ({
                    key: column.column_name,
                    label: column.column_name.toUpperCase(),
                    type:
                        column.data_type === "integer" || column.data_type === "numeric"
                            ? "number"
                            : column.data_type === "date" ||
                                column.data_type === "timestamp without time zone"
                                ? "date"
                                : "text",
                    editable: true,
                }));

                setTableLayout(layout);

                const empty = buildEmptyFilters(layout);
                setDraftFilters(empty);
                setAppliedFilters(empty);

                setSchemaReady(true);
            } catch (err) {
                console.error(`Error fetching schema for table: ${tableName}`, err);
                if (!alive) return;
                setError("Failed to fetch table schema");
                setSchemaReady(false);
            }
        };

        run();
        return () => {
            alive = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tableName, initialParamsKey]);

    // Optional convenience: quick check for "id" existence
    const hasId = useMemo(
        () => tableLayout.some((c) => c.key === "id"),
        [tableLayout]
    );

    return {
        tableLayout,
        schemaReady,
        error,
        setSchemaError: setError,
        draftFilters,
        setDraftFilters,
        appliedFilters,
        setAppliedFilters,
        hasId,
    };
};