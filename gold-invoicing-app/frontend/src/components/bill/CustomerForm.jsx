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
  onCreateNewCustomer
}) => {
  const handleHeaderChange = (field, value) => {
    setBillHeader(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="create-bill__header-section print-hide">
      <h2 className="create-bill__header-title">Customer Information</h2>
      <div className="create-bill__form-grid">
        {/* Customer Name with Search */}
        <div className="create-bill__form-group create-bill__form-group--relative">
          <label className="create-bill__label">
            Customer Name:
            {isNewCustomer && (
              <span style={{ marginLeft: 8, color: '#2a7a2a', fontSize: '0.8em', fontWeight: 600 }}>
                ✓ New customer will be created on submit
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
          />
          {showCustomerDropdown && (
            <div className="create-bill__dropdown">
              {filteredCustomers.length > 0 ? (
                filteredCustomers.map((customer) => (
                  <div
                    key={customer.id}
                    className="create-bill__dropdown-item"
                    onClick={() => onCustomerSelect(customer)}
                    onMouseEnter={(e) => e.target.classList.add('create-bill__dropdown-item--hover')}
                    onMouseLeave={(e) => e.target.classList.remove('create-bill__dropdown-item--hover')}
                  >
                    <strong>{customer.name}</strong><br />
                    <small>{customer.phone}</small>
                  </div>
                ))
              ) : customerSearchTerm.length > 0 ? (
                <>
                  <div className="create-bill__dropdown-item" style={{ color: '#888', fontStyle: 'italic' }}>
                    No matching customers
                  </div>
                  <div
                    className="create-bill__dropdown-item"
                    style={{ color: '#2a7a2a', fontWeight: 600, cursor: 'pointer' }}
                    onClick={onCreateNewCustomer}
                  >
                    + Create new customer
                  </div>
                </>
              ) : null}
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
      </div>
    </div>
  );
};

export default CustomerForm;
