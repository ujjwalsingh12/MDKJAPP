import React, { useEffect, useMemo, useRef, useState } from 'react';
import { insertUnifiedEntry } from '../api/index';
import { useCustomers } from '../hooks/useCustomers';
import ViewTables from "../components/ViewTables/ViewTables"; // assumes you have a ViewTables component to display recent entries
import 'bootstrap/dist/js/bootstrap.bundle.min.js'; // Import Bootstrap JS for dropdowns and other components
import './EntryDashboard.css'; // Custom styles for EntryDashboard

const EntryDashboard = () => {
    const [entryType, setEntryType] = useState('');
    const [form, setForm] = useState({
        dated: new Date().toISOString().slice(0, 10),
        bank: true,
        remark_text: null,
        bill_no: null,
        purity: null,
        weight: null,
        rate: null,
        cgst: null,
        sgst: null,
        igst: null,
        cash_amount: null,
        is_debit: false,
    });

    const customerInputRef = useRef(null);
    const dateInputRef     = useRef(null);

    const { customers, filteredCustomers, customerSearchTerm, setCustomerSearchTerm } = useCustomers();
    const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
    const [selectedCustomer, setSelectedCustomer] = useState(null);

    const handleCustomerSelect = (customer) => {
        setSelectedCustomer(customer);
        setCustomerSearchTerm(customer.name);
        setShowCustomerDropdown(false);
        sessionStorage.setItem('lastSelectedCustomer', JSON.stringify(customer));
    };

    useEffect(() => {
        const lastCustomer = sessionStorage.getItem('lastSelectedCustomer');
        if (lastCustomer) {
            const parsedCustomer = JSON.parse(lastCustomer);
            setSelectedCustomer(parsedCustomer);
            setCustomerSearchTerm(parsedCustomer.name);
        }
    }, []);

    const handleChange = (field, value) => {
        setForm(prev => ({ ...prev, [field]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!selectedCustomer) {
            alert('Please select a customer.');
            return;
        }

        // For bill entries compute grand_total as amount (insert_journal needs p_amount)
        const billAmount = entryType === 'bill'
            ? (form.weight || 0) * (form.rate || 0) * (1 + ((form.cgst || 0) + (form.sgst || 0) + (form.igst || 0)) / 100)
            : null;

        const payload = {
            ...form,
            entry_type: entryType,
            cust_id: selectedCustomer.cust_id,
            ...(entryType === 'bill' && { amount: billAmount }),
        };

        const confirmationMessage = `
    Please confirm the following details before submission:

    - Date: ${form.dated} (${new Date(form.dated).toLocaleDateString('en-US', { weekday: 'long' })})
    - ${selectedCustomer?.name || 'N/A'}
    - ${entryType || 'N/A'} Entry
    - ${form.bank ? 'BANK' : 'CASH'} Transaction
    ${entryType === 'bill' ? `
    Bill Details:
    - Bill No: ${form.bill_no || 'N/A'}
    - Purity: ${form.purity || 'N/A'}
    - Weight: ${form.weight || 'N/A'}
    - Rate: ${form.rate || 'N/A'}
    `.trim() : ''}
    ${entryType === 'cash' ? `
    Cash Details:
    - Cash Amount: ${new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(form.cash_amount || 0)}
    `.trim() : ''}
    ${entryType === 'stock' ? `
    Stock Details:
    - Purity: ${form.purity || 'N/A'}
    - Weight: ${form.weight || 'N/A'}
    `.trim() : ''}
    ${entryType === 'remarks' || form.remark_text ? `
    Remarks:
    - ${form.remark_text || 'N/A'}
    `.trim() : ''}
    `.trim();
        if (!window.confirm(confirmationMessage)) {
            return;
        }

        try {
            console.log('Submitting entry with payload:', { payload });
            await insertUnifiedEntry(payload);
            alert('Entry added successfully!');
            setForm({
                dated: new Date().toISOString().slice(0, 10),
                bank: false,
                remark_text: null,
                bill_no: null,
                purity: null,
                weight: null,
                rate: null,
                cgst: null,
                sgst: null,
                igst: null,
                cash_amount: null,
                is_debit: false
            });
        } catch (error) {
            console.error(error);
            alert(error?.response?.data?.error || 'Failed to insert entry.');
        }
    };

    const renderFields = () => {
        switch (entryType) {
            case 'bill':
                return (
                    <>
                        <div className="entry-dashboard__field">
                            <label>Bill No</label>
                            <input
                                className="entry-dashboard__input"
                                placeholder="Bill No"
                                value={form.bill_no}
                                onChange={(e) => handleChange('bill_no', e.target.value)}
                            />
                        </div>

                        <div className="entry-dashboard__field">
                            <div className="entry-dashboard__button-group">
                                <input
                                    className="entry-dashboard__input"
                                    placeholder="Purity"
                                    value={form.purity}
                                    onChange={(e) => handleChange('purity', e.target.value)}
                                />
                                {['18CT', '18CT HUID', '22CT', '22CT HUID', '99.5', '99.99', 'HUID'].map((option) => (
                                    <button
                                        key={option}
                                        type="button"
                                        className={`entry-dashboard__button ${form.purity === option ? 'entry-dashboard__button--active' : ''}`}
                                        onClick={() => handleChange('purity', option)}
                                    >
                                        {option}
                                    </button>
                                ))}
                                <label>Weight Details</label>
                            </div>
                            <input
                                className="entry-dashboard__input"
                                placeholder="Weight"
                                type="number"
                                value={form.weight || ''}
                                onChange={(e) => handleChange('weight', parseFloat(e.target.value) || 0)}
                            />
                            <input
                                className="entry-dashboard__input"
                                placeholder="Rate"
                                type="number"
                                value={form.rate || ''}
                                onChange={(e) => handleChange('rate', parseFloat(e.target.value) || 0)}
                            />
                        </div>

                        <div className="entry-dashboard__field">
                            <label>Taxes</label>
                            <input
                                className="entry-dashboard__input"
                                placeholder="CGST"
                                type="number"
                                value={form.cgst}
                                onChange={(e) => handleChange('cgst', parseFloat(e.target.value) || 0)}
                            />
                            <input
                                className="entry-dashboard__input"
                                placeholder="SGST"
                                type="number"
                                value={form.sgst}
                                onChange={(e) => handleChange('sgst', parseFloat(e.target.value) || 0)}
                            />
                            <input
                                className="entry-dashboard__input"
                                placeholder="IGST"
                                type="number"
                                value={form.igst}
                                onChange={(e) => handleChange('igst', parseFloat(e.target.value) || 0)}
                            />
                        </div>

                        <div className="entry-dashboard__button-group">
                            <button
                                type="button"
                                className={`entry-dashboard__button ${form.is_debit ? 'entry-dashboard__button--debit' : 'entry-dashboard__button--credit'}`}
                                onClick={() => handleChange('is_debit', !form.is_debit)}
                            >
                                {form.is_debit ? 'Debit' : 'Credit'}
                            </button>
                        </div>


                    </>
                );
            case 'cash':
                return (
                    <>

                        <div className="entry-dashboard__button-group div">
                            <input
                                className="entry-dashboard__input"
                                placeholder="Cash Amount"
                                type="number"
                                value={form.cash_amount}
                                onChange={(e) => handleChange('cash_amount', parseFloat(e.target.value) || 0)}
                                style={{ color: form.cash_amount < 0 ? 'red' : 'green' }}
                            />
                            <button
                                type="button"
                                className="entry-dashboard__button"
                                onClick={() => handleChange('cash_amount', (form.cash_amount || 0) * 100000)}
                            >
                                Convert to Lakhs
                            </button>
                            <button
                                type="button"
                                className={`entry-dashboard__button ${form.is_debit ? 'entry-dashboard__button--debit' : 'entry-dashboard__button--credit'}`}
                                onClick={() => {
                                    handleChange('is_debit', !form.is_debit);
                                }}
                            >
                                {form.is_debit ? 'Debit' : 'Credit'}
                            </button >
                        </div>

                    </>
                );
            case 'stock':
                return (
                    <>
                        <div className="entry-dashboard__field">
                            <div>
                                <div className="entry-dashboard__button-group div">
                                    <label >Purity</label>
                                    <input
                                        className="entry-dashboard__input"
                                        placeholder="Enter purity"
                                        value={form.purity}
                                        onChange={(e) => handleChange('purity', e.target.value)}
                                    />
                                    {['18CT', '18CT HUID', '22CT', '22CT HUID', '99.5', '99.99', 'HUID'].map((option) => (
                                        <button
                                            key={option}
                                            type="button"
                                            className={`entry-dashboard__button ${form.purity === option ? 'entry-dashboard__button--active' : ''}`}
                                            onClick={() => handleChange('purity', option)}
                                        >
                                            {option}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                        <input
                            className="entry-dashboard__input"
                            placeholder="Weight"
                            type="number"
                            value={form.weight || ''}
                            onChange={(e) => handleChange('weight', parseFloat(e.target.value) || 0)}
                        />
                        <button
                            type="button"
                            className={`entry-dashboard__button ${form.is_debit ? 'entry-dashboard__button--debit' : 'entry-dashboard__button--credit'}`}
                            onClick={() => handleChange('is_debit', !form.is_debit)}
                        >
                            {form.is_debit ? 'Debit' : 'Credit'}
                        </button>

                    </>
                );
            case 'remarks':
                return (
                    <textarea className="entry-dashboard__textarea" placeholder="Remark Text" value={form.remark_text} onChange={(e) => handleChange('remark_text', e.target.value)} />
                );
            default:
                return null;
        }
    };

    const [showTable, setShowTable] = useState(false);

    // ── Keyboard shortcuts ─────────────────────────────────────────────
    useEffect(() => {
        const TODAY    = () => new Date().toISOString().slice(0, 10);
        const YEST     = () => new Date(Date.now() - 86400000).toISOString().slice(0, 10);
        const DAY_B4   = () => new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);

        const onKeyDown = (e) => {
            const tag = (e.target?.tagName || '').toLowerCase();
            const inInput = tag === 'input' || tag === 'textarea' || e.target?.isContentEditable;

            // Ctrl+Enter → submit (fires even when inside an input)
            if (e.ctrlKey && e.key === 'Enter') {
                e.preventDefault();
                document.querySelector('button[type="submit"]')?.click();
                return;
            }

            // All remaining shortcuts require NOT being in a text input
            if (inInput) return;
            if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;

            switch (e.key.toLowerCase()) {
                // Entry type
                case 'b': setEntryType('bill');    break;
                case 'c': setEntryType('cash');    break;
                case 's': setEntryType('stock');   break;
                case 'r': setEntryType('remarks'); break;
                // Debit/credit toggle
                case 'd': setForm(p => ({ ...p, is_debit: !p.is_debit })); break;
                // Bank/cash toggle
                case 'f': setForm(p => ({ ...p, bank: !p.bank })); break;
                // Date shortcuts
                case 't': setForm(p => ({ ...p, dated: TODAY() }));  break;
                case 'y': setForm(p => ({ ...p, dated: YEST() }));   break;
                case 'u': setForm(p => ({ ...p, dated: DAY_B4() })); break;
                // Toggle recent entries
                case 'h': setShowTable(p => !p); break;
                // Focus fields
                case 'n':
                    customerInputRef.current?.focus();
                    customerInputRef.current?.select();
                    break;
                case 'w':
                    dateInputRef.current?.focus();
                    break;
                default: return;
            }
            e.preventDefault();
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    return (
        <div className="entry-dashboard__container">


            <form onSubmit={handleSubmit} className="entry-dashboard__form css-reset">
                {/* Keyboard hint bar */}
                <div style={{
                    display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '10px',
                    padding: '7px 10px', borderRadius: '8px',
                    background: 'var(--acc-chip-bg)', fontSize: '11px', color: 'var(--acc-muted)',
                    border: '1px solid var(--acc-border)'
                }}>
                    <span><kbd>B</kbd> Bill</span>
                    <span><kbd>C</kbd> Cash</span>
                    <span><kbd>S</kbd> Stock</span>
                    <span><kbd>R</kbd> Remarks</span>
                    <span style={{ borderLeft: '1px solid var(--acc-border)', paddingLeft: '10px' }}>
                        <kbd>D</kbd> Debit/Credit
                    </span>
                    <span><kbd>F</kbd> Bank/Cash</span>
                    <span style={{ borderLeft: '1px solid var(--acc-border)', paddingLeft: '10px' }}>
                        <kbd>T</kbd> Today <kbd>Y</kbd> Yesterday <kbd>U</kbd> Day Before
                    </span>
                    <span style={{ borderLeft: '1px solid var(--acc-border)', paddingLeft: '10px' }}>
                        <kbd>N</kbd> Customer <kbd>W</kbd> Date
                    </span>
                    <span style={{ borderLeft: '1px solid var(--acc-border)', paddingLeft: '10px' }}>
                        <kbd>Ctrl+↵</kbd> Submit
                    </span>
                    <span><kbd>H</kbd> Recent entries</span>
                </div>

                {/* Left: Buttons */}
                <div className="entry-dashboard__button-group-nav">
                    <div className="col-md-8 col-sm-12">
                        {['bill', 'cash', 'stock', 'remarks'].map((type) => (
                            <button
                                key={type}
                                type="button"
                                className={`entry-dashboard__button ${entryType === type ? 'entry-dashboard__button--active' : ''
                                    }`}
                                onClick={() => setEntryType(type)}
                            >
                                {type.charAt(0).toUpperCase() + type.slice(1)}
                            </button>
                        ))}
                        {/* </div> */}
                    </div>

                    {/* Right: Title
                        <div className="col-md-4 col-sm-12 text-md-end text-sm-start">
                            <h2 className="entry-dashboard__title mb-0">
                                {(entryType || 'Unified').toUpperCase()} Dashboard
                            </h2>
                        </div> */}

                    {/* </div> */}
                </div>

                <div className="entry-dashboard__field">
                    <button
                        type="button"
                        className={`entry-dashboard__button ${form.bank ? 'entry-dashboard__button--bank' : 'entry-dashboard__button--cash'}`}
                        onClick={() => handleChange('bank', !form.bank)}
                    >
                        {form.bank ? 'Bank Transaction' : 'Cash Transaction'}
                    </button>
                </div>
                <div className="entry-dashboard__field">
                    <label>Customer Name</label>
                    <input
                        ref={customerInputRef}
                        className="entry-dashboard__input"
                        value={customerSearchTerm}
                        placeholder="Search or enter customer name"
                        onChange={(e) => {
                            setCustomerSearchTerm(e.target.value);
                            setShowCustomerDropdown(true);
                        }}
                        onFocus={() => setShowCustomerDropdown(true)}
                    />
                    {showCustomerDropdown && (
                        <ul className="entry-dashboard__dropdown">
                            {filteredCustomers.map((c, i) => (
                                <li
                                    key={i}
                                    className="entry-dashboard__dropdown-item"
                                    onClick={() => handleCustomerSelect(c)}
                                >
                                    {c.name} ({c.phone}) <span style={{ color: '#888', fontSize: '0.85em' }}>{c.cust_id}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                    {selectedCustomer && (
                        <>
                            <input className="entry-dashboard__input" disabled value={selectedCustomer.cust_id} placeholder="Customer ID" />
                            <input className="entry-dashboard__input" disabled value={selectedCustomer.address} placeholder="Address" />
                        </>
                    )}
                </div>

                <div className="entry-dashboard__button-group">
                    <input ref={dateInputRef} type="date" className="entry-dashboard__input" value={form.dated} onChange={(e) => handleChange('dated', e.target.value)} />
                    <button
                        type="button"
                        className={`entry-dashboard__button ${form.dated === new Date().toISOString().slice(0, 10) ? 'entry-dashboard__button--active' : ''}`}
                        onClick={() => handleChange('dated', new Date().toISOString().slice(0, 10))}
                    >
                        Today
                    </button>
                    <button
                        type="button"
                        className={`entry-dashboard__button ${form.dated === new Date(Date.now() - 86400000).toISOString().slice(0, 10) ? 'entry-dashboard__button--active' : ''}`}
                        onClick={() => handleChange('dated', new Date(Date.now() - 86400000).toISOString().slice(0, 10))}
                    >
                        Yesterday
                    </button>
                    <button
                        type="button"
                        className={`entry-dashboard__button ${form.dated === new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10) ? 'entry-dashboard__button--active' : ''}`}
                        onClick={() => handleChange('dated', new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10))}
                    >
                        Day Before Yesterday
                    </button>
                </div>


                {renderFields()}

                <div className="entry-dashboard__summary summary-table">

                    <div className="">
                        <div className="row">
                            <div className="col text-center">
                                <h5>
                                    <strong>{entryType.toUpperCase()}</strong> SUMMARY
                                </h5>
                            </div>
                        </div>
                    </div>
                    {entryType == 'bill' && (
                        <div
                            className={`summary-row ${form.is_debit ? 'summary-row--debit' : 'summary-row--credit'
                                }`}
                        >

                            <strong>Formatted Amount</strong>
                            <span>
                                <strong>
                                    {new Intl.NumberFormat('en-IN', {
                                        style: 'currency',
                                        currency: 'INR'
                                    }).format(
                                        form.weight * form.rate * (1 + (form.cgst + form.sgst + form.igst) / 100) || 0
                                    )}
                                    <span> </span>
                                    {form.is_debit ? 'Debited' : 'Credited'}
                                </strong>
                            </span>

                        </div>)}

                    {entryType == 'cash' && (
                        <div
                            className={`summary-row ${form.is_debit ? 'summary-row--debit' : 'summary-row--credit'
                                }`}
                        >
                            <strong>Formatted Amount: </strong>
                            <span>
                                <strong>
                                    {new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(form.cash_amount || 0)}
                                    <span> </span>
                                    {form.is_debit ? 'Debited' : 'Credited'}
                                </strong>
                            </span>
                        </div>)}
                    {entryType == 'stock' && (

                        <div
                            className={`summary-row ${form.is_debit ? 'summary-row--debit' : 'summary-row--credit'
                                }`}
                        >
                            <strong>Final Weight: </strong>
                            <span>
                                <strong>
                                    {new Intl.NumberFormat('en-IN', { style: 'decimal', minimumFractionDigits: 3 }).format(form.weight || 0)}
                                    <span> </span>
                                    {form.is_debit ? 'Debited' : 'Credited'}
                                </strong>
                            </span>
                        </div>)}

                    <div className="summary-row">
                        <span>Date</span>
                        <span>
                            {form.dated} (
                            {new Date(form.dated).toLocaleDateString('en-US', { weekday: 'long' })}
                            )
                        </span>
                    </div>

                    <div className="summary-row">
                        <span>Customer Name</span>
                        <span>{selectedCustomer?.name || 'N/A'}</span>
                    </div>

                    <div className="summary-row">
                        <span>Entry Type</span>
                        <span>{entryType || 'N/A'}</span>
                    </div>

                    {entryType === 'bill' && (
                        <>
                            <div className="summary-row">
                                <span>Bill No</span>
                                <span>{form.bill_no || 'N/A'}</span>
                            </div>
                            <div className="summary-row">
                                <span>Purity</span>
                                <span>{form.purity || 'N/A'}</span>
                            </div>
                            <div className="summary-row">
                                <span>Weight</span>
                                <span>{form.weight || 'N/A'}</span>
                            </div>
                            <div className="summary-row">
                                <span>Rate</span>
                                <span>{form.rate || 'N/A'}</span>
                            </div>
                        </>
                    )}

                    {entryType === 'cash' && (
                        <div className="summary-row">
                            <span>Cash Amount</span>
                            <span>
                                {new Intl.NumberFormat('en-IN', {
                                    style: 'currency',
                                    currency: 'INR'
                                }).format(form.cash_amount || 0)}
                            </span>
                        </div>
                    )}

                    {entryType === 'stock' && (
                        <>
                            <div className="summary-row">
                                <span>Purity</span>
                                <span>{form.purity || 'N/A'}</span>
                            </div>
                            <div className="summary-row">
                                <span>Weight</span>
                                <span>{form.weight || 'N/A'}</span>
                            </div>
                        </>
                    )}

                    {entryType === 'remarks' && (
                        <div className="summary-row">
                            <span>Remark</span>
                            <span>{form.remark_text || 'N/A'}</span>
                        </div>
                    )}

                    <div className="summary-row">
                        <span>Bank Transaction</span>
                        <span>{form.bank ? 'Yes' : 'No'}</span>
                    </div>

                </div>
                <button type="submit" className="entry-dashboard__submit-button">Submit Entry</button>

                {
                    entryType !== 'remarks' && (
                        <textarea className="entry-dashboard__textarea" placeholder="Remark (Optional)" value={form.remark_text} onChange={(e) => handleChange('remark_text', e.target.value)} />
                    )
                }
            </form >

            <button
                type="button"
                className="entry-dashboard__toggle-button"
                onClick={() => setShowTable(!showTable)}
            >
                {showTable ? 'Hide Recent Entries' : 'Show Recent Entries'}
            </button>

            {
                showTable && (
                    <>
                        <h3 className="entry-dashboard__recent-title">Recent Journal Entries</h3>
                        <ViewTables
                            tableName={entryType || 'journal'}
                            initialParams={{
                                page_size: 5,
                                sort_by: 'id',
                                sort_order: "desc"
                            }}
                        />
                    </>
                )
            }
        </div >
    );
};

export default EntryDashboard;