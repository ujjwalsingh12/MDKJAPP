import React, { useEffect, useMemo, useState } from "react";
import { fetchAll } from "../api";
import ViewTables from "../components/ViewTables/ViewTables";
import "./Bills.css"; // optional (you can reuse Accounts.css too)
import "../pages/EntryDashboard.css"; // if you want same spacing / css-reset styles

export default function Bills() {
    const [bills, setBills] = useState([]);
    const [billSearchTerm, setBillSearchTerm] = useState("");
    const [overallMetrics, setOverallMetrics] = useState({
        totalBills: 0,
        totalBillAmount: 0,
        uniqueCustomers: 0,
    });

    // Load overall bills + metrics
    useEffect(() => {
        const loadBills = async () => {
            try {
                const res = await fetchAll("bill", { page: 1, page_size: 5000 });
                const rows = res.data || [];
                setBills(rows);

                // if your bill amount is wt * rate (no direct amount column in table)
                const totalBillAmount = rows.reduce((sum, b) => {
                    const wt = parseFloat(b.wt || 0);
                    const rate = parseFloat(b.rate || 0);
                    return sum + wt * rate;
                }, 0);

                const uniqueCustomers = new Set(rows.map((b) => (b.gstin || "").trim()).filter(Boolean)).size;

                setOverallMetrics({
                    totalBills: rows.length,
                    totalBillAmount,
                    uniqueCustomers,
                });
            } catch (err) {
                console.error("Failed to load bills:", err);
            }
        };

        loadBills();
    }, []);

    const filteredBills = useMemo(() => {
        if (!billSearchTerm) return bills;
        const q = billSearchTerm.toLowerCase();

        return bills.filter((b) => {
            const billNo = (b.bill_no ?? "").toString().toLowerCase();
            const gstin = (b.gstin ?? "").toString().toLowerCase();
            const purity = (b.purity ?? "").toString().toLowerCase();
            const dated = (b.dated ?? "").toString().toLowerCase();
            return (
                billNo.includes(q) ||
                gstin.includes(q) ||
                purity.includes(q) ||
                dated.includes(q)
            );
        });
    }, [billSearchTerm, bills]);

    return (
        <div className="bills__page">
            <div className="bills__header">
                <h1 className="bills__title">Bills</h1>
                <p className="bills__subtitle">View and search all bills.</p>
            </div>

            {/* Section 1: Overall Metrics */}
            <section className="bills__card">
                <div className="bills__card-head">
                    <h3 className="bills__card-title">Overall Metrics</h3>
                </div>

                <div className="bills__metrics">
                    <div className="bills__metric bills__metric--primary">
                        <div className="bills__metric-label">Total Bills</div>
                        <div className="bills__metric-value">{overallMetrics.totalBills}</div>
                    </div>

                    <div className="bills__metric bills__metric--success">
                        <div className="bills__metric-label">Unique Customers (GSTIN)</div>
                        <div className="bills__metric-value">{overallMetrics.uniqueCustomers}</div>
                    </div>

                    <div className="bills__metric bills__metric--info">
                        <div className="bills__metric-label">Total Bill Value (wt × rate)</div>
                        <div className="bills__metric-value">
                            ₹{overallMetrics.totalBillAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </div>
                    </div>
                </div>
            </section>

            {/* Section 2: Bills Table */}
            <section className="bills__card">
                <div className="bills__card-head">
                    <h3 className="bills__card-title">Bills Table</h3>
                </div>

                <div className="bills__field">
                    <label className="bills__label">Search (Bill No / GSTIN / Purity / Date)</label>
                    <input
                        className="bills__input"
                        value={billSearchTerm}
                        onChange={(e) => setBillSearchTerm(e.target.value)}
                        placeholder="e.g. BILL-101 or 09CKHPS... or 22K"
                    />
                </div>

                <div className="bills__table-wrap">
                    {/* Option A (recommended): let ViewTables fetch + paginate like your system already does */}
                    <ViewTables tableName="bill" initialParams={{ page: 1, page_size: 1000 }} />

                    {/* Option B (only if you want filtering to affect the table data):
                       That needs ViewTables/DataTable to accept external rows.
                       Right now ViewTables fetches internally, so the search above is only for your metrics list.
                    */}
                </div>
            </section>
        </div>
    );
}