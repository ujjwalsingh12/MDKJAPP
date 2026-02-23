import React, { useRef } from 'react';
import { useCustomers } from '../hooks/useCustomers';
import { useBillState } from '../hooks/useBillState';
import { useBillCalculations } from '../hooks/useBillCalculations';
import { useBillSubmit } from '../hooks/useBillSubmit';
import CustomerForm from './bill/CustomerForm';
import BillPreview from './bill/BillPreview';
import BillControls from './bill/BillControls';
import UsageInstructions from './bill/UsageInstructions';
import { storeInfo } from '../constants/storeConfig';
import './CreateBill.css';

const CreateBill = () => {
  const billRef = useRef();

  // Custom hooks for state management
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
  } = useBillState();

  const calculations = useBillCalculations(items, taxRates, hallmarking);

  const { handleSubmitBill } = useBillSubmit(billHeader, items, taxRates, customers, calculations, isNewCustomer);

  // Handle customer selection from dropdown — resets new-customer mode
  const handleCustomerSelect = (customer) => {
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

  // Handle customer search
  const handleCustomerSearch = (value) => {
    setCustomerSearchTerm(value);
    setBillHeader(prev => ({ ...prev, customerName: value }));
    setShowCustomerDropdown(value.length > 0);
    if (value.length === 0) setIsNewCustomer(false);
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
      <div className="bill-container">
        {/* Customer Information Form */}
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
          onCreateNewCustomer={() => {
            setIsNewCustomer(true);
            setShowCustomerDropdown(false);
          }}
        />

        {/* Bill Preview */}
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

        {/* Controls for taxes, hallmarking, and actions */}
        <BillControls
          taxRates={taxRates}
          setTaxRates={setTaxRates}
          hallmarking={hallmarking}
          setHallmarking={setHallmarking}
          onSubmit={handleSubmitBill}
          onPrint={handlePrint}
        />

        {/* Usage Instructions */}
        <UsageInstructions />
      </div>
    </div>
  );
};

export default CreateBill;
