import ViewTables from './ViewTables/ViewTables';

const Summary = () => {
    const tableHeaders = ['Product', 'Available Quantity'];
    const tableData = [
        ['Product A', 20],
        ['Product B', 10],
        // Add more rows as needed
    ];

    return (
        <div className="container">
            <h1 className="text-center my-4">Stock Management</h1>
            <ViewTables
                tableName="bill_credit_summary" // Replace with the actual table name for stock in your backend
                initialParams={{
                    // page_size: 10, // Default page size
                    // sort_by: "gstin", // Replace with the actual column name for sorting
                    sort_order: "asc", // Default sort order
                }}
            />
        </div>
    );
}
export default Summary;
