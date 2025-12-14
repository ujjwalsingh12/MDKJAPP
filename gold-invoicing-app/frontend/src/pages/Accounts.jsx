import React, { useEffect, useMemo, useState } from "react";
import { fetchAll, fetchByGSTIN } from "../api";
import ViewTables from "../components/ViewTables";
import CreateCustomer from "../components/CreateCustomer";
import "./Accounts.css";

export default function Accounts() {
    const [customers, setCustomers] = useState([]);
    const [customerSearchTerm, setCustomerSearchTerm] = useState("");
    const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
    const [selectedCustomer, setSelectedCustomer] = useState(null);
    const [journalEntries, setJournalEntries] = useState([]);

    const [overallMetrics, setOverallMetrics] = useState({
        totalCustomers: 0,
        totalJournalEntries: 0,
        totalBillAmount: 0,
    });

    // Load all customers
    useEffect(() => {
        const loadCustomers = async () => {
            try {
                const res = await fetchAll("customer_details", { page: 1, page_size: 100 });
                setCustomers(res.data || []);
                setOverallMetrics((prev) => ({ ...prev, totalCustomers: (res.data || []).length }));
            } catch (err) {
                console.error("Failed to load customers:", err);
            }
        };
        loadCustomers();
    }, []);

    // Load overall journal + metrics
    useEffect(() => {
        const loadMetrics = async () => {
            try {
                const res = await fetchAll("journal", { page: 1, page_size: 1000 });
                const entries = res.data || [];
                const totalBillAmount = entries
                    .filter((e) => e.entry_type === "bill")
                    .reduce((sum, e) => sum + parseFloat(e.amount || 0), 0);

                setOverallMetrics((prev) => ({
                    ...prev,
                    totalJournalEntries: entries.length,
                    totalBillAmount,
                }));
            } catch (err) {
                console.error("Failed to load journal entries:", err);
            }
        };
        loadMetrics();
    }, []);

    const filteredCustomers = useMemo(() => {
        if (!customerSearchTerm) return customers;
        const q = customerSearchTerm.toLowerCase();
        return customers.filter(
            (c) => c.name.toLowerCase().includes(q) || (c.phone || "").includes(customerSearchTerm)
        );
    }, [customerSearchTerm, customers]);

    const handleCustomerSelect = (customer) => {
        setSelectedCustomer(customer);
        setCustomerSearchTerm(customer.name);
        setShowCustomerDropdown(false);

        fetchByGSTIN("journal", customer.gstin)
            .then((res) => setJournalEntries(res.data || []))
            .catch((err) => {
                console.error("Failed to fetch customer journal:", err);
                setJournalEntries([]);
            });
    };

    const handleCustomerSearch = (val) => {
        setCustomerSearchTerm(val);
        setSelectedCustomer(null);
        setShowCustomerDropdown(val.trim().length > 0);
        setJournalEntries([]);
    };

    return (
        <div className="accounts__page">
            <div className="accounts__header">
                <h1 className="accounts__title">Accounts Overview</h1>
                <p className="accounts__subtitle">Customers, journal activity, and billing totals at a glance.</p>
            </div>

            {/* Section 1: Overall Metrics */}
            <section className="accounts__card">
                <div className="accounts__card-head">
                    <h3 className="accounts__card-title">Overall Metrics</h3>
                </div>

                <div className="accounts__metrics">
                    <div className="accounts__metric accounts__metric--primary">
                        <div className="accounts__metric-label">Total Customers</div>
                        <div className="accounts__metric-value">{overallMetrics.totalCustomers}</div>
                    </div>

                    <div className="accounts__metric accounts__metric--success">
                        <div className="accounts__metric-label">Total Journal Entries</div>
                        <div className="accounts__metric-value">{overallMetrics.totalJournalEntries}</div>
                    </div>

                    <div className="accounts__metric accounts__metric--info">
                        <div className="accounts__metric-label">Total Bill Amount</div>
                        <div className="accounts__metric-value">
                            ₹{overallMetrics.totalBillAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </div>
                    </div>
                </div>
            </section>

            {/* Section 2: Customer Summary */}
            <section className="accounts__card">
                <div className="accounts__card-head">
                    <h3 className="accounts__card-title">Customer Account Summary</h3>
                </div>

                <div className="accounts__field accounts__field--relative">
                    <label className="accounts__label">Search Customer by Name/Phone</label>
                    <input
                        className="accounts__input"
                        value={customerSearchTerm}
                        onChange={(e) => handleCustomerSearch(e.target.value)}
                        onFocus={() => setShowCustomerDropdown(customerSearchTerm.trim().length > 0)}
                        placeholder="e.g. Rajesh or 9876543210"
                    />

                    {showCustomerDropdown && (
                        <ul className="accounts__dropdown" role="listbox">
                            {filteredCustomers.length > 0 ? (
                                filteredCustomers.map((c) => (
                                    <li
                                        key={c.gstin}
                                        className="accounts__dropdown-item"
                                        onClick={() => handleCustomerSelect(c)}
                                        role="option"
                                    >
                                        <div className="accounts__dropdown-top">
                                            <strong className="accounts__dropdown-name">{c.name}</strong>
                                            <span className="accounts__dropdown-phone">({c.phone})</span>
                                        </div>
                                        <div className="accounts__dropdown-sub">{c.address}</div>
                                    </li>
                                ))
                            ) : (
                                <li className="accounts__dropdown-empty">No customers found</li>
                            )}
                        </ul>
                    )}
                </div>

                {selectedCustomer && (
                    <div className="accounts__customer-block">
                        <div className="accounts__customer-title">
                            Transactions for: <strong>{selectedCustomer.name}</strong>
                        </div>
                        <div className="accounts__customer-meta">GSTIN: {selectedCustomer.gstin}</div>

                        <div className="accounts__table-wrap">
                            <ViewTables
                                tableName="journal"
                                initialParams={{ page: 1, page_size: 1000, gstin: selectedCustomer.gstin }}
                            />
                        </div>
                    </div>
                )}
            </section>

            {/* Section 3: Create Customer (styled wrapper) */}
            <section className="accounts__card">
                <div className="accounts__card-head">
                    <h3 className="accounts__card-title">Add New Customer</h3>
                </div>
                <div className="accounts__create-customer">
                    <CreateCustomer />
                </div>
            </section>
        </div>
    );
}