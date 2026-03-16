import React, { useEffect, useMemo, useState } from 'react';
import { fetchAll } from '../api';
import ViewTables from './ViewTables/ViewTables';
import '../pages/Accounts.css';
import '../pages/EntryDashboard.css';

// ── helpers ───────────────────────────────────────────────────────────────────

const toNum = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

const money = (v) =>
    `₹${toNum(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fmtWt = (v) =>
    `${toNum(v).toLocaleString('en-IN', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} g`;

const isoDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

// ── compute bill_credit_summary equivalent from bill rows ─────────────────────
// Groups bill rows by purity → SUM(weight), SUM(amount), count of distinct bill_nos
// This replaces the dropped bill_credit_summary table (per DB_CHANGES_REFERENCE.md)

function computeBillSummary(rows) {
    // Per-purity aggregates (the bill_credit_summary replacement)
    const byPurity = {};
    // Per-bill groups for computing grand totals
    const byBill = {};

    for (const row of rows) {
        // Purity aggregates
        const p = row.purity || 'Unknown';
        if (!byPurity[p]) byPurity[p] = { purity: p, weight: 0, taxable: 0, bills: new Set() };
        byPurity[p].weight  += toNum(row.weight);
        byPurity[p].taxable += toNum(row.amount);
        byPurity[p].bills.add(row.bill_no);

        // Bill groups
        if (!byBill[row.bill_no]) byBill[row.bill_no] = [];
        byBill[row.bill_no].push(row);
    }

    // Compute overall totals using Bill Totals Formula (DB_SPEC.md)
    let totalWeight = 0, totalTaxable = 0, grandTotal = 0, billCount = 0;
    for (const [, items] of Object.entries(byBill)) {
        const first       = items[0];
        const taxable     = items.reduce((s, i) => s + toNum(i.amount), 0);
        const cgstRate    = toNum(first.cgst_rate);
        const sgstRate    = toNum(first.sgst_rate);
        const igstRate    = toNum(first.igst_rate);
        const hm          = toNum(first.hallmarking);
        const cgst        = taxable * cgstRate / 100;
        const sgst        = taxable * sgstRate / 100;
        const igst        = taxable * igstRate / 100;
        const grand       = taxable + cgst + sgst + igst + hm;
        totalWeight      += items.reduce((s, i) => s + toNum(i.weight), 0);
        totalTaxable     += taxable;
        grandTotal       += grand;
        billCount        += 1;
    }

    const purityRows = Object.values(byPurity)
        .map(p => ({ ...p, bills: p.bills.size }))
        .sort((a, b) => b.weight - a.weight);

    return { purityRows, totalWeight, totalTaxable, grandTotal, billCount };
}

// ── main component ────────────────────────────────────────────────────────────

export default function Summary() {
    const [billRows, setBillRows] = useState([]);
    const [loading,  setLoading]  = useState(true);

    useEffect(() => {
        (async () => {
            setLoading(true);
            try {
                const res = await fetchAll('bill', { page: 1, page_size: 10000 });
                setBillRows(res?.data || []);
            } catch (e) {
                console.error('Summary load failed:', e);
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    // Computed bill_credit_summary equivalent (per DB_CHANGES_REFERENCE.md)
    const summary = useMemo(() => computeBillSummary(billRows), [billRows]);

    if (loading) return (
        <div className="accounts__page">
            <div className="accounts__header"><h1 className="accounts__title">Bill Summary</h1></div>
            <section className="accounts__card"><div style={{ opacity: 0.7 }}>Loading…</div></section>
        </div>
    );

    return (
        <div className="accounts__page">
            <div className="accounts__header">
                <h1 className="accounts__title">Bill Summary</h1>
                <p className="accounts__subtitle">
                    Purity-wise bill totals computed from <strong>bill</strong> table
                    (replaces dropped <code>bill_credit_summary</code>).
                </p>
            </div>

            {/* ── Overall metrics ── */}
            <section className="accounts__card">
                <div className="accounts__card-head">
                    <h3 className="accounts__card-title">Overall Metrics</h3>
                </div>
                <div className="accounts__metrics">
                    <div className="accounts__metric accounts__metric--primary">
                        <div className="accounts__metric-label">Total Bills</div>
                        <div className="accounts__metric-value">{summary.billCount}</div>
                    </div>
                    <div className="accounts__metric accounts__metric--success">
                        <div className="accounts__metric-label">Grand Total</div>
                        <div className="accounts__metric-value">{money(summary.grandTotal)}</div>
                    </div>
                    <div className="accounts__metric">
                        <div className="accounts__metric-label">Taxable Amount</div>
                        <div className="accounts__metric-value">{money(summary.totalTaxable)}</div>
                    </div>
                    <div className="accounts__metric accounts__metric--info">
                        <div className="accounts__metric-label">Total Weight Sold</div>
                        <div className="accounts__metric-value">{fmtWt(summary.totalWeight)}</div>
                    </div>
                </div>
            </section>

            {/* ── Purity-wise summary (bill_credit_summary replacement) ── */}
            <section className="accounts__card">
                <div className="accounts__card-head">
                    <h3 className="accounts__card-title">Purity-wise Bill Summary</h3>
                </div>

                {summary.purityRows.length === 0 ? (
                    <div style={{ opacity: 0.8 }}>{loading ? 'Loading…' : 'No bill data found.'}</div>
                ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
                        {summary.purityRows.map((p) => (
                            <div key={p.purity} className="accounts__metric" style={{ padding: 14 }}>
                                <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 8 }}>{p.purity}</div>
                                <div style={{ fontSize: 13 }}>Weight: <strong>{fmtWt(p.weight)}</strong></div>
                                <div style={{ fontSize: 13 }}>Taxable: <strong>{money(p.taxable)}</strong></div>
                                <div style={{ fontSize: 11, opacity: 0.6, marginTop: 4 }}>
                                    {p.bills} bill{p.bills !== 1 ? 's' : ''}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </section>

            {/* ── Bill table (ViewTables) ── */}
            <section className="accounts__card">
                <div className="accounts__card-head">
                    <h3 className="accounts__card-title">bill (all line items)</h3>
                </div>
                <div className="accounts__table-wrap">
                    <ViewTables tableName="bill" initialParams={{ page: 1, page_size: 50 }} />
                </div>
            </section>
        </div>
    );
}
