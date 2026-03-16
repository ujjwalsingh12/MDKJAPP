import React, { useEffect, useMemo, useState } from "react";
import { fetchAll } from "../api";
import ViewTables from "../components/ViewTables/ViewTables";
import "./Accounts.css";
import "../pages/EntryDashboard.css";

const safeNum = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
};

const formatINR = (n) =>
    `₹${safeNum(n).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;

const isoDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : "");

const maxDate = (a, b) => (!a ? b : !b ? a : (a > b ? a : b));

function computeJournalMetrics(entries) {
    let totalCredits = 0,
        totalDebits = 0,
        billTotal = 0,
        cashTotal = 0,
        bankTotal = 0,
        nonBankTotal = 0,
        remarksCount = 0,
        lastDated = "";

    for (const e of entries) {
        const amt = safeNum(e.amount);
        const dated = isoDate(e.dated);

        if (dated) lastDated = maxDate(lastDated, dated);

        if (e.entry_type === "remarks") {
            remarksCount += 1;
            continue; // remarks generally have no amount
        }

        if (e.is_debit) totalDebits += amt;
        else totalCredits += amt;

        if (e.entry_type === "bill") billTotal += amt;
        if (e.entry_type === "cash") cashTotal += amt;

        if (e.bank) bankTotal += amt;
        else nonBankTotal += amt;
    }

    return {
        totalCredits,
        totalDebits,
        net: totalCredits - totalDebits,
        billTotal,
        cashTotal,
        bankTotal,
        nonBankTotal,
        remarksCount,
        lastDated,
    };
}

function computeCustomerSummaries(customers, journalEntries) {
    const map = new Map();

    for (const c of customers) {
        map.set(c.cust_id, {
            cust_id: c.cust_id,
            gstin: c.gstin,
            name: c.name,
            phone: c.phone,
            address: c.address,
            totalCredits: 0,
            totalDebits: 0,
            billTotal: 0,
            cashTotal: 0,
            entriesCount: 0,
            lastDated: "",
        });
    }

    for (const e of journalEntries) {
        const cust_id = e.cust_id;
        if (!map.has(cust_id)) {
            map.set(cust_id, {
                cust_id,
                gstin: "",
                name: "(Unknown Party)",
                phone: "",
                address: "",
                totalCredits: 0,
                totalDebits: 0,
                billTotal: 0,
                cashTotal: 0,
                entriesCount: 0,
                lastDated: "",
            });
        }

        const row = map.get(cust_id);
        row.entriesCount += 1;

        const dated = isoDate(e.dated);
        if (dated) row.lastDated = maxDate(row.lastDated, dated);

        if (e.entry_type === "remarks") continue;

        const amt = safeNum(e.amount);
        if (e.is_debit) row.totalDebits += amt;
        else row.totalCredits += amt;

        if (e.entry_type === "bill") row.billTotal += amt;
        if (e.entry_type === "cash") row.cashTotal += amt;
    }

    return Array.from(map.values()).map((r) => ({
        ...r,
        net: r.totalCredits - r.totalDebits,
    }));
}

export default function Accounts() {
    const [customers, setCustomers] = useState([]);
    const [allJournal, setAllJournal] = useState([]);

    const [customerSearchTerm, setCustomerSearchTerm] = useState("");
    const [selectedCustomer, setSelectedCustomer] = useState(null);

    // Filters for selected customer
    const [filters, setFilters] = useState({
        from: "",
        to: "",
        entryType: "all", // all | bill | cash | remarks
        direction: "all", // all | debit | credit
        channel: "all", // all | bank | nonbank
        minAmount: "",
        maxAmount: "",
        suspiciousOnly: false,
    });

    // Load customers + whole journal once
    useEffect(() => {
        (async () => {
            const cRes = await fetchAll("customer_details", { page: 1, page_size: 2000 });
            setCustomers(cRes.data || []);

            const jRes = await fetchAll("journal", { page: 1, page_size: 5000 });
            setAllJournal(jRes.data || []);
        })().catch((err) => console.error("Accounts load failed:", err));
    }, []);

    const overallMetrics = useMemo(
        () => computeJournalMetrics(allJournal),
        [allJournal]
    );

    const customerSummaries = useMemo(
        () => computeCustomerSummaries(customers, allJournal),
        [customers, allJournal]
    );

    const filteredCustomers = useMemo(() => {
        const q = customerSearchTerm.trim().toLowerCase();
        if (!q) return customerSummaries;

        return customerSummaries.filter((c) => {
            const name    = (c.name    || "").toLowerCase();
            const phone   = (c.phone   || "").toString();
            const gstin   = (c.gstin   || "").toLowerCase();
            const cust_id = (c.cust_id || "").toLowerCase();
            return name.includes(q) || phone.includes(q) || gstin.includes(q) || cust_id.includes(q);
        });
    }, [customerSearchTerm, customerSummaries]);

    const topCustomersByBill = useMemo(() => {
        return [...customerSummaries]
            .sort((a, b) => b.billTotal - a.billTotal)
            .slice(0, 5);
    }, [customerSummaries]);

    const suspicious = useMemo(() => {
        // tune these thresholds as you like
        const BIG = 1_00_00_000; // 1 crore
        return allJournal.filter((e) => {
            const amt = safeNum(e.amount);
            const isBig = amt >= BIG;
            const dated = isoDate(e.dated);
            const isWeirdDated = !dated;
            const noCustId = !e.cust_id;
            const remarksWithAmount = e.entry_type === "remarks" && safeNum(e.amount) > 0;
            return isBig || isWeirdDated || noCustId || remarksWithAmount;
        });
    }, [allJournal]);

    const handleSelectCustomer = (c) => {
        setSelectedCustomer(c);
    };

    const buildInitialParamsForViewTables = () => {
        if (!selectedCustomer?.cust_id) return { page: 1, page_size: 1000 };

        const p = { page: 1, page_size: 2000, cust_id: selectedCustomer.cust_id };

        if (filters.from) p.from = filters.from;
        if (filters.to) p.to = filters.to;
        if (filters.entryType !== "all") p.entry_type = filters.entryType;
        if (filters.direction !== "all") p.is_debit = filters.direction === "debit";
        if (filters.channel !== "all") p.bank = filters.channel === "bank";
        if (filters.minAmount) p.min_amount = filters.minAmount;
        if (filters.maxAmount) p.max_amount = filters.maxAmount;
        if (filters.suspiciousOnly) p.suspicious = true;

        return p;
    };

    return (
        <div className="accounts__page">
            <div className="accounts__header">
                <h1 className="accounts__title">Accounts Overview</h1>
                <p className="accounts__subtitle">
                    Ledger summary, customer balances, and quick anomaly checks.
                </p>
            </div>

            {/* Overall Metrics */}
            <section className="accounts__card">
                <div className="accounts__card-head">
                    <h3 className="accounts__card-title">Overall Ledger Summary</h3>
                </div>

                <div className="accounts__metrics">
                    <div className="accounts__metric">
                        <div className="accounts__metric-label">Total Customers</div>
                        <div className="accounts__metric-value">{customers.length}</div>
                    </div>

                    <div className="accounts__metric">
                        <div className="accounts__metric-label">Total Entries</div>
                        <div className="accounts__metric-value">{allJournal.length}</div>
                    </div>

                    <div className="accounts__metric">
                        <div className="accounts__metric-label">Total Credits</div>
                        <div className="accounts__metric-value">{formatINR(overallMetrics.totalCredits)}</div>
                    </div>

                    <div className="accounts__metric">
                        <div className="accounts__metric-label">Total Debits</div>
                        <div className="accounts__metric-value">{formatINR(overallMetrics.totalDebits)}</div>
                    </div>

                    <div className="accounts__metric accounts__metric--primary">
                        <div className="accounts__metric-label">Net (Credits − Debits)</div>
                        <div className="accounts__metric-value">{formatINR(overallMetrics.net)}</div>
                    </div>

                    <div className="accounts__metric">
                        <div className="accounts__metric-label">Bills Total</div>
                        <div className="accounts__metric-value">{formatINR(overallMetrics.billTotal)}</div>
                    </div>

                    <div className="accounts__metric">
                        <div className="accounts__metric-label">Cash Movements Total</div>
                        <div className="accounts__metric-value">{formatINR(overallMetrics.cashTotal)}</div>
                    </div>

                    <div className="accounts__metric">
                        <div className="accounts__metric-label">Bank Total</div>
                        <div className="accounts__metric-value">{formatINR(overallMetrics.bankTotal)}</div>
                    </div>

                    <div className="accounts__metric">
                        <div className="accounts__metric-label">Non-Bank Total</div>
                        <div className="accounts__metric-value">{formatINR(overallMetrics.nonBankTotal)}</div>
                    </div>

                    <div className="accounts__metric">
                        <div className="accounts__metric-label">Remarks Entries</div>
                        <div className="accounts__metric-value">{overallMetrics.remarksCount}</div>
                    </div>

                    <div className="accounts__metric">
                        <div className="accounts__metric-label">Last Activity</div>
                        <div className="accounts__metric-value">{overallMetrics.lastDated || "—"}</div>
                    </div>
                </div>
            </section>

            {/* Top Customers */}
            <section className="accounts__card">
                <div className="accounts__card-head">
                    <h3 className="accounts__card-title">Top Parties by Bill Volume</h3>
                </div>

                <div className="accounts__table-wrap">
                    <table className="table table-sm table-hover">
                        <thead>
                            <tr>
                                <th>Party</th>
                                <th>GSTIN</th>
                                <th className="text-end">Bills Total</th>
                                <th className="text-end">Net</th>
                                <th>Last</th>
                            </tr>
                        </thead>
                        <tbody>
                            {topCustomersByBill.map((c) => (
                                <tr key={c.cust_id} style={{ cursor: "pointer" }} onClick={() => handleSelectCustomer(c)}>
                                    <td><strong>{c.name}</strong></td>
                                    <td>{c.gstin}</td>
                                    <td className="text-end">{formatINR(c.billTotal)}</td>
                                    <td className="text-end">{formatINR(c.net)}</td>
                                    <td>{c.lastDated || "—"}</td>
                                </tr>
                            ))}
                            {topCustomersByBill.length === 0 && (
                                <tr><td colSpan={5} className="text-muted">No data yet.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>

            {/* Customer Summary + Select */}
            <section className="accounts__card">
                <div className="accounts__card-head">
                    <h3 className="accounts__card-title">Customer Account Summary</h3>
                </div>

                <div className="accounts__field accounts__field--relative">
                    <label className="accounts__label">Search by Name / Phone / GSTIN</label>
                    <input
                        className="accounts__input"
                        value={customerSearchTerm}
                        onChange={(e) => setCustomerSearchTerm(e.target.value)}
                        placeholder="e.g. MDKJ or 9415... or 09CKH..."
                    />
                </div>

                <div className="accounts__table-wrap">
                    <table className="table table-sm table-hover">
                        <thead>
                            <tr>
                                <th>Party</th>
                                <th>GSTIN</th>
                                <th className="text-end">Net</th>
                                <th className="text-end">Bills</th>
                                <th className="text-end">Cash</th>
                                <th className="text-end">Entries</th>
                                <th>Last</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredCustomers.slice(0, 50).map((c) => (
                                <tr key={c.cust_id} style={{ cursor: "pointer" }} onClick={() => handleSelectCustomer(c)}>
                                    <td><strong>{c.name}</strong></td>
                                    <td>{c.gstin}</td>
                                    <td className="text-end">{formatINR(c.net)}</td>
                                    <td className="text-end">{formatINR(c.billTotal)}</td>
                                    <td className="text-end">{formatINR(c.cashTotal)}</td>
                                    <td className="text-end">{c.entriesCount}</td>
                                    <td>{c.lastDated || "—"}</td>
                                </tr>
                            ))}
                            {filteredCustomers.length === 0 && (
                                <tr><td colSpan={7} className="text-muted">No customers found.</td></tr>
                            )}
                        </tbody>
                    </table>
                    {filteredCustomers.length > 50 && (
                        <div className="text-muted" style={{ padding: "8px 0" }}>
                            Showing first 50 matches. Refine search to narrow.
                        </div>
                    )}
                </div>
            </section>

            {/* Selected Customer Ledger + Filters */}
            {selectedCustomer && (
                <section className="accounts__card">
                    <div className="accounts__card-head">
                        <h3 className="accounts__card-title">
                            Ledger: {selectedCustomer.name}
                        </h3>
                        <div className="text-muted">ID: {selectedCustomer.cust_id}{selectedCustomer.gstin ? ` · GSTIN: ${selectedCustomer.gstin}` : ""}</div>
                    </div>

                    <div className="accounts__filters">
                        <input
                            className="accounts__input"
                            type="date"
                            value={filters.from}
                            onChange={(e) => setFilters((p) => ({ ...p, from: e.target.value }))}
                            placeholder="From"
                        />
                        <input
                            className="accounts__input"
                            type="date"
                            value={filters.to}
                            onChange={(e) => setFilters((p) => ({ ...p, to: e.target.value }))}
                            placeholder="To"
                        />

                        <select
                            className="accounts__input"
                            value={filters.entryType}
                            onChange={(e) => setFilters((p) => ({ ...p, entryType: e.target.value }))}
                        >
                            <option value="all">All types</option>
                            <option value="bill">Bill</option>
                            <option value="cash">Cash</option>
                            <option value="remarks">Remarks</option>
                        </select>

                        <select
                            className="accounts__input"
                            value={filters.direction}
                            onChange={(e) => setFilters((p) => ({ ...p, direction: e.target.value }))}
                        >
                            <option value="all">Debit/Credit</option>
                            <option value="debit">Debit</option>
                            <option value="credit">Credit</option>
                        </select>

                        <select
                            className="accounts__input"
                            value={filters.channel}
                            onChange={(e) => setFilters((p) => ({ ...p, channel: e.target.value }))}
                        >
                            <option value="all">Bank/Non-bank</option>
                            <option value="bank">Bank</option>
                            <option value="nonbank">Non-bank</option>
                        </select>

                        <input
                            className="accounts__input"
                            inputMode="decimal"
                            value={filters.minAmount}
                            onChange={(e) => setFilters((p) => ({ ...p, minAmount: e.target.value }))}
                            placeholder="Min amount"
                        />
                        <input
                            className="accounts__input"
                            inputMode="decimal"
                            value={filters.maxAmount}
                            onChange={(e) => setFilters((p) => ({ ...p, maxAmount: e.target.value }))}
                            placeholder="Max amount"
                        />

                        <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <input
                                type="checkbox"
                                checked={filters.suspiciousOnly}
                                onChange={(e) => setFilters((p) => ({ ...p, suspiciousOnly: e.target.checked }))}
                            />
                            Suspicious only
                        </label>
                    </div>

                    <div className="accounts__table-wrap">
                        <ViewTables tableName="journal" initialParams={buildInitialParamsForViewTables()} />
                    </div>
                </section>
            )}

            {/* Anomalies */}
            <section className="accounts__card">
                <div className="accounts__card-head">
                    <h3 className="accounts__card-title">Quick Anomaly Watch</h3>
                    <div className="text-muted">Large amounts / missing dates / weird remark amounts</div>
                </div>

                <div className="accounts__table-wrap">
                    <table className="table table-sm">
                        <thead>
                            <tr>
                                <th>Dated</th>
                                <th>Customer ID</th>
                                <th>Type</th>
                                <th className="text-end">Amount</th>
                                <th>Bank</th>
                                <th>Debit?</th>
                            </tr>
                        </thead>
                        <tbody>
                            {suspicious.slice(0, 20).map((e) => (
                                <tr key={`${e.id}-${e.entry_id}`}>
                                    <td>{isoDate(e.dated) || "—"}</td>
                                    <td>{e.cust_id}</td>
                                    <td>{e.entry_type}</td>
                                    <td className="text-end">{e.amount == null ? "—" : formatINR(e.amount)}</td>
                                    <td>{e.bank ? "Yes" : "No"}</td>
                                    <td>{e.is_debit ? "Yes" : "No"}</td>
                                </tr>
                            ))}
                            {suspicious.length === 0 && (
                                <tr><td colSpan={6} className="text-muted">No anomalies detected.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    );
}