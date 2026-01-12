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
                const res = await fetchAll("bill_credit_summary", { page: 1, page_size: 1000 });
                setSummary(res?.data || []);
            } catch (e) {
                console.error("Failed to load bill_credit_summary:", e);
                setSummary([]);
            } finally {
                setLoadingSummary(false);
            }
        };
        loadSummary();
    }, []);

    // Group purity => { cashRow, bankRow }
    const grouped = useMemo(() => {
        const map = new Map();
        for (const r of summary) {
            const purity = (r?.purity ?? "UNKNOWN").toString();
            const bank = !!r?.bank;

            if (!map.has(purity)) map.set(purity, { purity, cash: null, bank: null });
            const obj = map.get(purity);
            if (bank) obj.bank = r;
            else obj.cash = r;
        }
        return Array.from(map.values()).sort((a, b) => a.purity.localeCompare(b.purity));
    }, [summary]);

    // Totals (across all purity + both bank/cash)
    const totals = useMemo(() => {
        let totalWeight = 0;
        let weightedRateNumerator = 0; // sum(weight * avg_rate)
        let approxValue = 0;

        for (const r of summary) {
            const w = toNum(r?.total_weight);
            const rate = toNum(r?.average_rate);

            totalWeight += w;
            weightedRateNumerator += w * rate;
            approxValue += w * rate; // approximation using avg_rate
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
                    Powered by <strong>bill_credit_summary</strong> (net stock + avg rate). Raw movements are in <strong>stock</strong>.
                </p>
            </div>

            {/* Overall Metrics */}
            <section className="accounts__card">
                <div className="accounts__card-head">
                    <h3 className="accounts__card-title">Overall Metrics</h3>
                </div>

                <div className="accounts__metrics">
                    <div className="accounts__metric accounts__metric--primary">
                        <div className="accounts__metric-label">Summary Rows</div>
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

            {/* Purity-wise cards (Cash vs Bank) */}
            <section className="accounts__card">
                <div className="accounts__card-head">
                    <h3 className="accounts__card-title">Purity Summary (Cash vs Bank)</h3>
                </div>

                {grouped.length === 0 ? (
                    <div style={{ opacity: 0.8 }}>{loadingSummary ? "Loading…" : "No summary data found."}</div>
                ) : (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 12 }}>
                        {grouped.map((g) => {
                            const cashW = toNum(g.cash?.total_weight);
                            const cashR = toNum(g.cash?.average_rate);
                            const bankW = toNum(g.bank?.total_weight);
                            const bankR = toNum(g.bank?.average_rate);

                            const cashV = cashW * cashR;
                            const bankV = bankW * bankR;

                            const updated =
                                g.cash?.last_updated || g.bank?.last_updated || null;

                            return (
                                <div key={g.purity} className="accounts__metric" style={{ padding: 14 }}>
                                    <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 8 }}>{g.purity}</div>

                                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                                        <div style={{ border: "1px solid rgba(255,255,255,0.08)", borderRadius: 10, padding: 10 }}>
                                            <div style={{ opacity: 0.8, fontSize: 12, marginBottom: 6 }}>Cash</div>
                                            <div style={{ fontSize: 13 }}>Weight: <strong>{fmt(cashW, 3)}</strong></div>
                                            <div style={{ fontSize: 13 }}>Avg rate: <strong>{fmtRate(cashR)}</strong></div>
                                            <div style={{ fontSize: 13 }}>Value: <strong>{money(cashV)}</strong></div>
                                        </div>

                                        <div style={{ border: "1px solid rgba(255,255,255,0.08)", borderRadius: 10, padding: 10 }}>
                                            <div style={{ opacity: 0.8, fontSize: 12, marginBottom: 6 }}>Bank</div>
                                            <div style={{ fontSize: 13 }}>Weight: <strong>{fmt(bankW, 3)}</strong></div>
                                            <div style={{ fontSize: 13 }}>Avg rate: <strong>{fmtRate(bankR)}</strong></div>
                                            <div style={{ fontSize: 13 }}>Value: <strong>{money(bankV)}</strong></div>
                                        </div>
                                    </div>

                                    {updated && (
                                        <div style={{ marginTop: 10, fontSize: 12, opacity: 0.7 }}>
                                            Last updated: <strong>{updated}</strong>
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
                    <h3 className="accounts__card-title">bill_credit_summary (computed)</h3>
                </div>
                <div className="accounts__table-wrap">
                    <ViewTables tableName="bill_credit_summary" initialParams={{ page: 1, page_size: 1000 }} />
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