import React from 'react';

const CustomerForm = ({
  billHeader,
  setBillHeader,
  customerSearchTerm,
  filteredCustomers,
  showCustomerDropdown,
  onCustomerSearch,
  onCustomerSelect,
  setShowCustomerDropdown,
  isNewCustomer,
  isCreatingCustomer,
  onCreateNewCustomer
}) => {
  const handleHeaderChange = (field, value) => {
    setBillHeader(prev => ({ ...prev, [field]: value }));
  };

  const customerLinked = !!billHeader.customerCustId;

  return (
    <div className="create-bill__header-section print-hide">
      <h2 className="create-bill__header-title">Customer Information</h2>
      <div className="create-bill__form-grid">

        {/* Customer Name with Search */}
        <div className="create-bill__form-group create-bill__form-group--relative">
          <label className="create-bill__label">
            Customer Name:
            {isCreatingCustomer && (
              <span style={{ marginLeft: 8, color: '#888', fontSize: '0.8em' }}>
                Creating...
              </span>
            )}
            {!isCreatingCustomer && customerLinked && isNewCustomer && (
              <span style={{ marginLeft: 8, color: '#2a7a2a', fontSize: '0.8em', fontWeight: 600 }}>
                ✓ Created — ID: {billHeader.customerCustId}
              </span>
            )}
            {!isCreatingCustomer && customerLinked && !isNewCustomer && (
              <span style={{ marginLeft: 8, color: '#1a5a9a', fontSize: '0.8em', fontWeight: 600 }}>
                ✓ Selected — ID: {billHeader.customerCustId}
              </span>
            )}
            {!isCreatingCustomer && !customerLinked && customerSearchTerm.length > 0 && (
              <span style={{ marginLeft: 8, color: '#c0392b', fontSize: '0.8em', fontWeight: 600 }}>
                ✗ No customer linked
              </span>
            )}
          </label>
          <input
            type="text"
            className="create-bill__input"
            value={customerSearchTerm}
            onChange={(e) => onCustomerSearch(e.target.value)}
            onFocus={() => setShowCustomerDropdown(customerSearchTerm.length > 0)}
            placeholder="Search or enter customer name"
            disabled={isCreatingCustomer}
          />
          {showCustomerDropdown && (
            <div className="create-bill__dropdown">
              {filteredCustomers.length === 0 && (
                <div className="create-bill__dropdown-item" style={{ color: '#888', fontStyle: 'italic' }}>
                  No matching customers
                </div>
              )}
              {filteredCustomers.map((customer) => (
                <div
                  key={customer.cust_id}
                  className="create-bill__dropdown-item"
                  onClick={() => onCustomerSelect(customer)}
                >
                  <strong>{customer.name}</strong>
                  <small style={{ marginLeft: 8, color: '#888' }}>{customer.phone}</small>
                  <small style={{ marginLeft: 8, color: '#aaa' }}>{customer.cust_id}</small>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Customer Phone */}
        <div className="create-bill__form-group">
          <label className="create-bill__label">Customer Phone:</label>
          <input
            type="text"
            className="create-bill__input"
            value={billHeader.customerPhone}
            onChange={(e) => handleHeaderChange('customerPhone', e.target.value)}
          />
        </div>

        {/* Customer GSTIN */}
        <div className="create-bill__form-group">
          <label className="create-bill__label">Customer GSTIN:</label>
          <input
            type="text"
            className="create-bill__input"
            value={billHeader.customerGstin || ''}
            onChange={(e) => handleHeaderChange('customerGstin', e.target.value)}
            placeholder="Optional"
          />
        </div>

        {/* Customer Address */}
        <div className="create-bill__form-group">
          <label className="create-bill__label">Customer Address:</label>
          <textarea
            className="create-bill__textarea"
            value={billHeader.customerAddress}
            onChange={(e) => handleHeaderChange('customerAddress', e.target.value)}
          />
        </div>

        {/* Customer Email */}
        <div className="create-bill__form-group">
          <label className="create-bill__label">Customer Email:</label>
          <input
            type="email"
            className="create-bill__input"
            value={billHeader.customerEmail}
            onChange={(e) => handleHeaderChange('customerEmail', e.target.value)}
          />
        </div>

        {/* Bill Date */}
        <div className="create-bill__form-group">
          <label className="create-bill__label">Bill Date:</label>
          <input
            type="date"
            className="create-bill__input"
            value={billHeader.date}
            onChange={(e) => handleHeaderChange('date', e.target.value)}
          />
        </div>

        {/* Bill Number */}
        <div className="create-bill__form-group">
          <label className="create-bill__label">Bill Number:</label>
          <input
            type="text"
            className="create-bill__input"
            value={billHeader.billNumber}
            onChange={(e) => handleHeaderChange('billNumber', e.target.value)}
          />
        </div>

        {/* Payment Type */}
        <div className="create-bill__form-group">
          <label className="create-bill__label">Payment Type:</label>
          <select
            className="create-bill__input"
            value={billHeader.paymentType || ''}
            onChange={(e) => handleHeaderChange('paymentType', e.target.value)}
          >
            <option value="">— Not Specified —</option>
            <option value="Cash">Cash</option>
            <option value="UPI">UPI</option>
            <option value="Credit Card">Credit Card</option>
            <option value="Debit Card">Debit Card</option>
            <option value="Bank Transfer">Bank Transfer</option>
            <option value="Cheque">Cheque</option>
          </select>
        </div>

        {/* Create new customer button — spans full width, below all fields */}
        {!isCreatingCustomer && !customerLinked && customerSearchTerm.length > 0 && (
          <div style={{ gridColumn: '1 / -1' }}>
            <button
              type="button"
              onClick={onCreateNewCustomer}
              style={{
                padding: '8px 18px',
                backgroundColor: '#2a7a2a',
                color: 'white',
                border: 'none',
                borderRadius: 4,
                cursor: 'pointer',
                fontSize: '13px',
                fontWeight: 600
              }}
            >
              + Create "{customerSearchTerm}" as new customer
            </button>
          </div>
        )}
        {isCreatingCustomer && (
          <div style={{ gridColumn: '1 / -1', color: '#888', fontSize: '13px' }}>
            Creating customer...
          </div>
        )}

      </div>
    </div>
  );
};

export default CustomerForm;
