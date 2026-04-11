import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { fetchAll } from "../api";
import { storeInfo } from "../constants/storeConfig";
import { formatCurrency, convertToWords } from "../utils/calculations";
import BillHeader from "../components/bill/BillHeader";
import CompanyGate from "../components/CompanyGate";
import { useCompany } from "../CompanyContext";
import "./Bills.css";
import "../components/CreateBill.css";

const formatDate = (d) => {
    if (!d) return "";
    return new Date(d).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

export default function Bills() {
    const navigate = useNavigate();
    const { company } = useCompany();
    const showPurity = company.features.showPurity;
    const cols = showPurity ? 7 : 6;  // tfoot colSpan
    const [billDetails, setBillDetails] = useState([]);
    const [customers, setCustomers] = useState({});
    const [expandedBillNo, setExpandedBillNo] = useState(null);
    const [printBill, setPrintBill] = useState(null);

    useEffect(() => {
        const load = async () => {
            try {
                const [detailsRes, custRes] = await Promise.all([
                    fetchAll("bill", { page: 1, page_size: 10000 }),
                    fetchAll("customer_details", { page: 1, page_size: 10000 }),
                ]);
                const rows = detailsRes.data || [];
                setBillDetails(rows);

                const custMap = {};
                (custRes.data || []).forEach((c) => {
                    if (c.cust_id != null) custMap[c.cust_id] = c;
                });
                setCustomers(custMap);
            } catch (err) {
                console.error("Failed to load bill details:", err);
            }
        };
        load();
    }, []);

    // Group bill rows by bill_no, sort newest first
    const groupedBills = useMemo(() => {
        const groups = {};
        billDetails.forEach((row) => {
            if (!groups[row.bill_no]) groups[row.bill_no] = [];
            groups[row.bill_no].push(row);
        });

        return Object.entries(groups)
            .map(([bill_no, rows]) => {
                const first = rows[0];
                const cust = first.cust_id != null ? customers[first.cust_id] : null;

                // Compute totals from per-item rows (grand_total is no longer stored)
                const taxableTotal = rows.reduce((s, i) => s + (parseFloat(i.amount) || 0), 0);
                const cgstRate     = parseFloat(first.cgst_rate || 0);
                const sgstRate     = parseFloat(first.sgst_rate || 0);
                const igstRate     = parseFloat(first.igst_rate || 0);
                const hallmarking  = parseFloat(first.hallmarking || 0);
                const cgst_amount  = taxableTotal * cgstRate / 100;
                const sgst_amount  = taxableTotal * sgstRate / 100;
                const igst_amount  = taxableTotal * igstRate / 100;
                const grand_total  = taxableTotal + cgst_amount + sgst_amount + igst_amount + hallmarking;

                return {
                    bill_no,
                    dated: first.dated,
                    cust_id: first.cust_id,
                    customerName: cust?.name || first.customer_name || "Walk-in Customer",
                    customerPhone: cust?.phone || "",
                    customerGstin: cust?.gstin || "",
                    customerAddress: cust?.address || "",
                    customerEmail: cust?.email || "",
                    paymentType: first.payment_type || "",
                    grand_total,
                    cgst_amount,
                    sgst_amount,
                    igst_amount,
                    cgstRate,
                    sgstRate,
                    igstRate,
                    hallmarking,
                    items: rows,
                };
            })
            .sort((a, b) => new Date(b.dated) - new Date(a.dated));
    }, [billDetails, customers]);

    const metrics = useMemo(() => ({
        totalBills: groupedBills.length,
        totalAmount: groupedBills.reduce((s, b) => s + b.grand_total, 0),
        uniqueCustomers: new Set(groupedBills.map((b) => b.cust_id).filter(Boolean)).size,
    }), [groupedBills]);

    const handlePrint = (bill) => {
        setPrintBill(bill);
        setTimeout(() => window.print(), 100);
    };

    const handleEdit = (bill) => {
        navigate('/create-bill', { state: { editBill: bill } });
    };

    const taxableTotal = (bill) =>
        bill.items.reduce((s, i) => s + (parseFloat(i.amount) || 0), 0);

    return (
        <div className="bills__page">

            {/* ── PRINT-ONLY AREA ── */}
            {printBill && (
                <div className="bills__print bill-preview">
                    <BillHeader storeInfo={storeInfo} />

                    <div className="bill-info">
                        <div className="bill-customer">
                            <h3 className="bill-section-title">Bill To:</h3>
                            <p className="bill-customer-name">
                                <strong>{printBill.customerName}</strong>
                            </p>
                            {printBill.customerPhone && (
                                <p className="bill-customer-detail">Phone: {printBill.customerPhone}</p>
                            )}
                            {printBill.customerGstin && (
                                <p className="bill-customer-detail">GSTIN: {printBill.customerGstin}</p>
                            )}
                            {printBill.customerAddress && (
                                <p className="bill-customer-detail">{printBill.customerAddress}</p>
                            )}
                            {printBill.customerEmail && (
                                <p className="bill-customer-detail">Email: {printBill.customerEmail}</p>
                            )}
                        </div>
                        <div className="bill-metadata">
                            <p className="bill-metadata-line">
                                <strong>Bill No.:</strong> {printBill.bill_no}
                            </p>
                            <p className="bill-metadata-line">
                                <strong>Date:</strong> {formatDate(printBill.dated)}
                            </p>
                            {printBill.paymentType && (
                                <p className="bill-metadata-line">
                                    <strong>Payment:</strong> {printBill.paymentType}
                                </p>
                            )}
                        </div>
                    </div>

                    <table className="create-bill__table">
                        <thead className="create-bill__table-head">
                            <tr className="create-bill__table-row create-bill__table-row--header">
                                <th className="create-bill__table-cell create-bill__table-cell--header create-bill__table-cell--center">S.No</th>
                                <th className="create-bill__table-cell create-bill__table-cell--header">Description</th>
                                <CompanyGate only="mdkj">
                                    <th className="create-bill__table-cell create-bill__table-cell--header create-bill__table-cell--center">Purity</th>
                                </CompanyGate>
                                <th className="create-bill__table-cell create-bill__table-cell--header create-bill__table-cell--center">HSN/SAC</th>
                                <th className="create-bill__table-cell create-bill__table-cell--header create-bill__table-cell--center">Wt (g)</th>
                                <th className="create-bill__table-cell create-bill__table-cell--header create-bill__table-cell--right">Rate (₹)</th>
                                <th className="create-bill__table-cell create-bill__table-cell--header create-bill__table-cell--right">Amount (₹)</th>
                            </tr>
                        </thead>
                        <tbody className="create-bill__table-body">
                            {printBill.items.map((item, i) => (
                                <tr key={item.id} className="create-bill__table-row">
                                    <td className="create-bill__table-cell create-bill__table-cell--center">{i + 1}</td>
                                    <td className="create-bill__table-cell">{item.description}</td>
                                    <CompanyGate only="mdkj">
                                        <td className="create-bill__table-cell create-bill__table-cell--center">{item.purity || '—'}</td>
                                    </CompanyGate>
                                    <td className="create-bill__table-cell create-bill__table-cell--center">{item.hsn_sac}</td>
                                    <td className="create-bill__table-cell create-bill__table-cell--center">
                                        {parseFloat(item.weight || 0).toFixed(3)}
                                    </td>
                                    <td className="create-bill__table-cell create-bill__table-cell--right">
                                        ₹{formatCurrency(item.rate)}
                                    </td>
                                    <td className="create-bill__table-cell create-bill__table-cell--right">
                                        ₹{formatCurrency(item.amount)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "16px" }}>
                        <div className="bill-totals-container">
                            <table className="bill-totals-table">
                                <tbody>
                                    <tr>
                                        <td className="bill-totals-label bold-cell">Total Taxable</td>
                                        <td className="bill-totals-value bold-cell right-align">₹{formatCurrency(taxableTotal(printBill))}</td>
                                    </tr>
                                    <tr>
                                        <td className="bill-totals-label">CGST {printBill.cgstRate}%</td>
                                        <td className="bill-totals-value right-align">₹{formatCurrency(printBill.cgst_amount)}</td>
                                    </tr>
                                    <tr>
                                        <td className="bill-totals-label">SGST {printBill.sgstRate}%</td>
                                        <td className="bill-totals-value right-align">₹{formatCurrency(printBill.sgst_amount)}</td>
                                    </tr>
                                    <tr>
                                        <td className="bill-totals-label">IGST {printBill.igstRate}%</td>
                                        <td className="bill-totals-value right-align">₹{formatCurrency(printBill.igst_amount)}</td>
                                    </tr>
                                    {printBill.hallmarking > 0 && (
                                        <tr>
                                            <td className="bill-totals-label">Hallmarking Charges</td>
                                            <td className="bill-totals-value right-align">₹{formatCurrency(printBill.hallmarking)}</td>
                                        </tr>
                                    )}
                                    <tr>
                                        <td className="grand-total-label">Grand Total</td>
                                        <td className="grand-total-value right-align">₹{formatCurrency(printBill.grand_total)}</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div className="bottom-fixed">
                        <div className="amount-in-words">
                            <strong>Amount in word(s):</strong>
                            <br />
                            <span style={{ fontSize: "16px", fontWeight: "bold", color: "#333" }}>
                                {convertToWords(Math.round(printBill.grand_total))}
                            </span>
                        </div>
                        <div style={{ textAlign: "center", marginTop: "40px", color: "#666" }}>
                            <p style={{ margin: 0, fontSize: "16px" }}>{storeInfo.thankYouMessage}</p>
                            <p style={{ margin: 20, fontSize: "11px" }}>This is a computer generated bill</p>
                        </div>
                    </div>
                </div>
            )}

            {/* ── SCREEN CONTENT ── */}
            <div className="bills__page-screen">
                <div className="bills__header">
                    <h1 className="bills__title">Bills</h1>
                </div>

                <section className="bills__card">
                    <div className="bills__card-head">
                        <h3 className="bills__card-title">Overview</h3>
                    </div>
                    <div className="bills__metrics">
                        <div className="bills__metric bills__metric--primary">
                            <div className="bills__metric-label">Total Bills</div>
                            <div className="bills__metric-value">{metrics.totalBills}</div>
                        </div>
                        <div className="bills__metric bills__metric--success">
                            <div className="bills__metric-label">Unique Customers</div>
                            <div className="bills__metric-value">{metrics.uniqueCustomers}</div>
                        </div>
                        <div className="bills__metric bills__metric--info">
                            <div className="bills__metric-label">Total Bill Value</div>
                            <div className="bills__metric-value">
                                ₹{metrics.totalAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                            </div>
                        </div>
                    </div>
                </section>

                <section className="bills__card">
                    <div className="bills__card-head">
                        <h3 className="bills__card-title">Bill History</h3>
                    </div>

                    {groupedBills.length === 0 ? (
                        <p style={{ color: "var(--acc-muted)", textAlign: "center", padding: "24px 0" }}>
                            No bills found.
                        </p>
                    ) : (
                        <div className="bills__history-list">
                            {groupedBills.map((bill) => (
                                <div key={bill.bill_no} className="bills__history-item">
                                    <div
                                        className="bills__history-header"
                                        onClick={() =>
                                            setExpandedBillNo((prev) =>
                                                prev === bill.bill_no ? null : bill.bill_no
                                            )
                                        }
                                    >
                                        <div className="bills__history-info">
                                            <span className="bills__history-billno">{bill.bill_no}</span>
                                            <span className="bills__history-customer">{bill.customerName}</span>
                                            <span className="bills__history-date">{formatDate(bill.dated)}</span>
                                            {bill.paymentType && (
                                                <span className="bills__history-payment">{bill.paymentType}</span>
                                            )}
                                            <span className="bills__history-count">
                                                {bill.items.length} item{bill.items.length !== 1 ? "s" : ""}
                                            </span>
                                        </div>
                                        <div className="bills__history-actions">
                                            <span className="bills__history-total">
                                                ₹{formatCurrency(bill.grand_total)}
                                            </span>
                                            <button
                                                className="bills__btn bills__btn--edit"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleEdit(bill);
                                                }}
                                            >
                                                Edit
                                            </button>
                                            <button
                                                className="bills__btn bills__btn--print"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handlePrint(bill);
                                                }}
                                            >
                                                Print
                                            </button>
                                            <span className="bills__history-chevron">
                                                {expandedBillNo === bill.bill_no ? "▲" : "▼"}
                                            </span>
                                        </div>
                                    </div>

                                    {expandedBillNo === bill.bill_no && (
                                        <div className="bills__history-expand">
                                            <table className="bills__items-table">
                                                <thead>
                                                    <tr>
                                                        <th>#</th>
                                                        <th>Description</th>
                                                        <CompanyGate only="mdkj"><th>Purity</th></CompanyGate>
                                                        <th>HSN/SAC</th>
                                                        <th className="r">Wt (g)</th>
                                                        <th className="r">Rate (₹)</th>
                                                        <th className="r">Amount (₹)</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {bill.items.map((item, i) => (
                                                        <tr key={item.id}>
                                                            <td>{i + 1}</td>
                                                            <td>{item.description}</td>
                                                            <CompanyGate only="mdkj"><td>{item.purity || '—'}</td></CompanyGate>
                                                            <td>{item.hsn_sac}</td>
                                                            <td className="r">{parseFloat(item.weight || 0).toFixed(3)}</td>
                                                            <td className="r">₹{formatCurrency(item.rate)}</td>
                                                            <td className="r">₹{formatCurrency(item.amount)}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                                <tfoot>
                                                    <tr className="bills__tfoot-sub">
                                                        <td colSpan={cols} className="r">Taxable Total</td>
                                                        <td className="r">₹{formatCurrency(taxableTotal(bill))}</td>
                                                    </tr>
                                                    <tr className="bills__tfoot-sub">
                                                        <td colSpan={cols} className="r">CGST</td>
                                                        <td className="r">₹{formatCurrency(bill.cgst_amount)}</td>
                                                    </tr>
                                                    <tr className="bills__tfoot-sub">
                                                        <td colSpan={cols} className="r">SGST</td>
                                                        <td className="r">₹{formatCurrency(bill.sgst_amount)}</td>
                                                    </tr>
                                                    {bill.igst_amount > 0 && (
                                                        <tr className="bills__tfoot-sub">
                                                            <td colSpan={cols} className="r">IGST</td>
                                                            <td className="r">₹{formatCurrency(bill.igst_amount)}</td>
                                                        </tr>
                                                    )}
                                                    {bill.hallmarking > 0 && (
                                                        <tr className="bills__tfoot-sub">
                                                            <td colSpan={cols} className="r">Hallmarking</td>
                                                            <td className="r">₹{formatCurrency(bill.hallmarking)}</td>
                                                        </tr>
                                                    )}
                                                    <tr className="bills__tfoot-grand">
                                                        <td colSpan={cols} className="r">Grand Total</td>
                                                        <td className="r">₹{formatCurrency(bill.grand_total)}</td>
                                                    </tr>
                                                </tfoot>
                                            </table>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            </div>
        </div>
    );
}
