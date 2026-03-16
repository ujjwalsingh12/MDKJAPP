import React, { useEffect, useMemo, useState } from "react";
import { fetchAll } from "../api";
import ViewTables from "../components/ViewTables/ViewTables";
import "./Accounts.css";
import "../pages/EntryDashboard.css";

const toNum = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
};

const money = (v) =>
    `₹${toNum(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fmt = (v, digits = 3) =>
    toNum(v).toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits });

const fmtRate = (v) =>
    toNum(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function Stock() {
    const [summary, setSummary] = useState([]);
    const [loadingSummary, setLoadingSummary] = useState(false);

    useEffect(() => {
        const loadSummary = async () => {
            setLoadingSummary(true);
            try {
                const res = await fetchAll("stock_summary", { page: 1, page_size: 1000 });
                // dedicated /stock_summary/all route returns {data: [...], status: "success"}
                // generic /table/all returns a plain list — handle both
                const payload = res?.data;
                setSummary(Array.isArray(payload) ? payload : (payload?.data || []));
            } catch (e) {
                console.error("Failed to load stock_summary:", e);
                setSummary([]);
            } finally {
                setLoadingSummary(false);
            }
        };
        loadSummary();
    }, []);

    // Totals across all purity rows
    const totals = useMemo(() => {
        let totalWeight = 0;
        let weightedRateNumerator = 0;
        let approxValue = 0;

        for (const r of summary) {
            const w    = toNum(r?.total_weight);
            const rate = toNum(r?.avg_rate);

            totalWeight           += w;
            weightedRateNumerator += w * rate;
            approxValue           += w * rate;
        }

        const weightedAvgRate = totalWeight > 0 ? weightedRateNumerator / totalWeight : 0;

        return {
            totalRows: summary.length,
            totalWeight,
            weightedAvgRate,
            approxValue,
        };
    }, [summary]);

    return (
        <div className="accounts__page">
            <div className="accounts__header">
                <h1 className="accounts__title">Stock Overview</h1>
                <p className="accounts__subtitle">
                    Powered by <strong>stock_summary</strong> (WAC per purity). Raw movements are in <strong>stock</strong>.
                </p>
            </div>

            {/* Overall Metrics */}
            <section className="accounts__card">
                <div className="accounts__card-head">
                    <h3 className="accounts__card-title">Overall Metrics</h3>
                </div>

                <div className="accounts__metrics">
                    <div className="accounts__metric accounts__metric--primary">
                        <div className="accounts__metric-label">Purity Buckets</div>
                        <div className="accounts__metric-value">{loadingSummary ? "…" : totals.totalRows}</div>
                    </div>

                    <div className="accounts__metric accounts__metric--success">
                        <div className="accounts__metric-label">Total Weight</div>
                        <div className="accounts__metric-value">{loadingSummary ? "…" : fmt(totals.totalWeight, 3)}</div>
                    </div>

                    <div className="accounts__metric accounts__metric--info">
                        <div className="accounts__metric-label">Weighted Avg Rate</div>
                        <div className="accounts__metric-value">{loadingSummary ? "…" : fmtRate(totals.weightedAvgRate)}</div>
                    </div>

                    <div className="accounts__metric">
                        <div className="accounts__metric-label">Approx Stock Value</div>
                        <div className="accounts__metric-value">{loadingSummary ? "…" : money(totals.approxValue)}</div>
                    </div>
                </div>
            </section>

            {/* Per-purity WAC cards */}
            <section className="accounts__card">
                <div className="accounts__card-head">
                    <h3 className="accounts__card-title">Purity-wise WAC Summary</h3>
                </div>

                {summary.length === 0 ? (
                    <div style={{ opacity: 0.8 }}>{loadingSummary ? "Loading…" : "No summary data found."}</div>
                ) : (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
                        {[...summary].sort((a, b) => (a.purity || "").localeCompare(b.purity || "")).map((r) => {
                            const w    = toNum(r.total_weight);
                            const rate = toNum(r.avg_rate);
                            const val  = w * rate;
                            const updated = r.last_updated
                                ? new Date(r.last_updated).toLocaleString("en-IN")
                                : null;

                            return (
                                <div key={r.purity} className="accounts__metric" style={{ padding: 14 }}>
                                    <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 8 }}>{r.purity}</div>
                                    <div style={{ fontSize: 13 }}>Weight: <strong>{fmt(w, 3)} g</strong></div>
                                    <div style={{ fontSize: 13 }}>Avg rate: <strong>{fmtRate(rate)}</strong></div>
                                    <div style={{ fontSize: 13 }}>Value: <strong>{money(val)}</strong></div>
                                    {updated && (
                                        <div style={{ marginTop: 8, fontSize: 11, opacity: 0.7 }}>
                                            Last updated: {updated}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </section>

            {/* Tables */}
            <section className="accounts__card">
                <div className="accounts__card-head">
                    <h3 className="accounts__card-title">stock_summary (WAC)</h3>
                </div>
                <div className="accounts__table-wrap">
                    <ViewTables tableName="stock_summary" initialParams={{ page: 1, page_size: 1000 }} />
                </div>
            </section>

            <section className="accounts__card">
                <div className="accounts__card-head">
                    <h3 className="accounts__card-title">stock (raw movements)</h3>
                </div>
                <div className="accounts__table-wrap">
                    <ViewTables tableName="stock" initialParams={{ page: 1, page_size: 1000 }} />
                </div>
            </section>
        </div>
    );
}
