import React, { useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useCustomers } from '../hooks/useCustomers';
import { useBillState } from '../hooks/useBillState';
import { useBillCalculations } from '../hooks/useBillCalculations';
import { useBillSubmit } from '../hooks/useBillSubmit';
import CustomerForm from './bill/CustomerForm';
import BillPreview from './bill/BillPreview';
import BillControls from './bill/BillControls';
import BillConfirmModal from './bill/BillConfirmModal';
import UsageInstructions from './bill/UsageInstructions';
import { storeInfo } from '../constants/storeConfig';
import { addRecord } from '../api';
import './CreateBill.css';

const CreateBill = () => {
  const billRef = useRef();
  const [isCreatingCustomer, setIsCreatingCustomer] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const location = useLocation();
  const editBill = location.state?.editBill ?? null;

  const { customers, filteredCustomers, customerSearchTerm, setCustomerSearchTerm } = useCustomers();

  const {
    billHeader,
    setBillHeader,
    items,
    setItems,
    taxRates,
    setTaxRates,
    hallmarking,
    setHallmarking,
    selectedRowIndex,
    setSelectedRowIndex,
    showCustomerDropdown,
    setShowCustomerDropdown,
    isNewCustomer,
    setIsNewCustomer
  } = useBillState(editBill);

  const calculations = useBillCalculations(items, taxRates, hallmarking);
  const {
    handleSubmitBill,
    hasBeenSubmitted,
    submittedBill,
    handleDeductStock,
    deducting,
    clearSubmittedBill,
  } = useBillSubmit(billHeader, items, taxRates, customers, calculations);

  // Handle customer selection from dropdown — customer already exists in DB
  const handleCustomerSelect = (customer) => {
    console.debug('[CreateBill] Customer selected from dropdown:', customer);
    setBillHeader(prev => ({
      ...prev,
      customerName: customer.name,
      customerPhone: customer.phone,
      customerAddress: customer.address,
      customerEmail: customer.email,
      customerGstin: customer.gstin || '',
      customerCustId: customer.cust_id || ''
    }));
    setCustomerSearchTerm(customer.name);
    setShowCustomerDropdown(false);
    setIsNewCustomer(false);
  };

  // Handle customer search input
  const handleCustomerSearch = (value) => {
    console.debug('[CreateBill] Customer search input:', JSON.stringify(value));
    setCustomerSearchTerm(value);
    setBillHeader(prev => ({ ...prev, customerName: value, customerCustId: '' }));
    setShowCustomerDropdown(value.length > 0);
    if (value.length === 0) setIsNewCustomer(false);
  };

  // Create new customer immediately in DB, get back the generated cust_id
  const handleCreateNewCustomer = async () => {
    if (!billHeader.customerName?.trim()) {
      alert('Please enter a customer name first.');
      return;
    }
    setIsCreatingCustomer(true);
    setShowCustomerDropdown(false);
    console.debug('[CreateBill] Creating new customer:', billHeader.customerName);

    try {
      const res = await addRecord('customer_details', {
        name: billHeader.customerName.trim(),
        phone: billHeader.customerPhone || null,
        address: billHeader.customerAddress || null,
        email: billHeader.customerEmail || null,
        gstin: billHeader.customerGstin || null,
      });

      console.debug('[CreateBill] addRecord response:', res.data);

      if (res.data?.status === 'success') {
        const custId = res.data.data?.cust_id;
        console.debug('[CreateBill] New customer cust_id:', custId);
        setBillHeader(prev => ({ ...prev, customerCustId: custId }));
        setIsNewCustomer(true);
      } else {
        alert(`Failed to create customer: ${res.data?.message || 'Unknown error'}`);
      }
    } catch (err) {
      console.error('[CreateBill] Error creating customer:', err.response?.data || err.message);
      alert(`Failed to create customer: ${err.response?.data?.message || err.message}`);
    } finally {
      setIsCreatingCustomer(false);
    }
  };

  // Show confirmation modal before submitting — validate customer first
  const handleRequestSubmit = () => {
    if (!billHeader.customerCustId) {
      alert('Please create or select a customer before submitting the bill.');
      return;
    }
    setShowConfirmModal(true);
  };

  // Handle print
  const handlePrint = () => {
    const printContent = billRef.current.innerHTML;
    const printWindow = window.open('', '', 'height=600,width=800');
    printWindow.document.write(`
      <html>
        <head>
          <title>Print Bill - ${billHeader.billNumber}</title>
        </head>
        <body>${printContent}</body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  };

  return (
    <div className="bill-scope">
      <div className={`bill-container${hasBeenSubmitted ? '' : ' bill-container--draft'}`}>

        {!hasBeenSubmitted && (
          <div className="bill-draft-banner">
            <span className="bill-draft-banner__icon">&#9888;</span>
            <div className="bill-draft-banner__text">
              <strong>Bill not submitted.</strong>
              {' '}Submit before printing — this copy is not saved to the database.
            </div>
          </div>
        )}

        {editBill && (
          <div style={{
            background: '#fff8e1',
            border: '1.5px solid #f9a825',
            borderRadius: '8px',
            padding: '10px 16px',
            marginBottom: '12px',
            fontSize: '13px',
            color: '#5d4037',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <span style={{ fontSize: '16px' }}>✏️</span>
            <span>
              Editing bill <strong>{editBill.bill_no}</strong> — submitting will save a new entry with this bill number.
              Delete the original from <strong>Journal</strong> view if needed.
            </span>
          </div>
        )}
        <CustomerForm
          billHeader={billHeader}
          setBillHeader={setBillHeader}
          customerSearchTerm={customerSearchTerm}
          filteredCustomers={filteredCustomers}
          showCustomerDropdown={showCustomerDropdown}
          onCustomerSearch={handleCustomerSearch}
          onCustomerSelect={handleCustomerSelect}
          setShowCustomerDropdown={setShowCustomerDropdown}
          isNewCustomer={isNewCustomer}
          isCreatingCustomer={isCreatingCustomer}
          onCreateNewCustomer={handleCreateNewCustomer}
        />

        <BillPreview
          ref={billRef}
          storeInfo={storeInfo}
          billHeader={billHeader}
          items={items}
          setItems={setItems}
          selectedRowIndex={selectedRowIndex}
          setSelectedRowIndex={setSelectedRowIndex}
          calculations={calculations}
          taxRates={taxRates}
          hallmarking={hallmarking}
        />

        <BillControls
          taxRates={taxRates}
          setTaxRates={setTaxRates}
          hallmarking={hallmarking}
          setHallmarking={setHallmarking}
          onSubmit={handleRequestSubmit}
          onPrint={handlePrint}
        />

        {submittedBill && (
          <div className="bill-stock-deduct print-hide">
            <div className="bill-stock-deduct__body">
              <div className="bill-stock-deduct__title">
                Bill <strong>{submittedBill.billNumber}</strong> submitted
              </div>
              <div className="bill-stock-deduct__subtitle">
                Deduct the sold items from stock to keep WAC accurate.
              </div>
              <div className="bill-stock-deduct__items">
                {Object.entries(
                  submittedBill.items.reduce((acc, i) => {
                    if (i.purity && i.weight > 0)
                      acc[i.purity] = (acc[i.purity] || 0) + i.weight;
                    return acc;
                  }, {})
                ).map(([purity, weight]) => (
                  <span key={purity} className="bill-stock-deduct__chip">
                    {purity}: {weight.toFixed(3)} g
                  </span>
                ))}
              </div>
            </div>
            <div className="bill-stock-deduct__actions">
              <button
                className="bill-stock-deduct__btn-deduct"
                onClick={handleDeductStock}
                disabled={deducting}
              >
                {deducting ? 'Deducting…' : 'Deduct from Stock'}
              </button>
              <button
                className="bill-stock-deduct__btn-skip"
                onClick={clearSubmittedBill}
                disabled={deducting}
              >
                Skip
              </button>
            </div>
          </div>
        )}

        <UsageInstructions />
      </div>

      {showConfirmModal && (
        <BillConfirmModal
          billHeader={billHeader}
          items={items}
          taxRates={taxRates}
          hallmarking={hallmarking}
          calculations={calculations}
          onConfirm={() => {
            setShowConfirmModal(false);
            handleSubmitBill();
          }}
          onCancel={() => setShowConfirmModal(false)}
        />
      )}
    </div>
  );
};

export default CreateBill;
