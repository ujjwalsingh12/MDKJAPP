import React from 'react';

const BillInfo = ({ billHeader }) => {
  return (
    <div className="bill-info">
      <div className="bill-customer">
        <h3 className="bill-section-title">Bill To:</h3>
        <p className="bill-customer-name">
          <strong>{billHeader.customerName || 'Customer Name'}</strong>
        </p>
        {billHeader.customerPhone && (
          <p className="bill-customer-detail">Phone: {billHeader.customerPhone}</p>
        )}
        {billHeader.customerGstin && (
          <p className="bill-customer-detail">GSTIN: {billHeader.customerGstin}</p>
        )}
        {billHeader.customerAddress && (
          <p className="bill-customer-detail" style={{ whiteSpace: 'pre-line' }}>
            {billHeader.customerAddress}
          </p>
        )}
        {billHeader.customerEmail && (
          <p className="bill-customer-detail">Email: {billHeader.customerEmail}</p>
        )}
      </div>
      <div className="bill-metadata">
        <p className="bill-metadata-line">
          <strong>Bill No.:</strong> {billHeader.billNumber}
        </p>
        <p className="bill-metadata-line">
          <strong>Date:</strong> {new Date(billHeader.date).toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
          }).replace(/ /g, ' ')}
        </p>
        {billHeader.paymentType && (
          <p className="bill-metadata-line">
            <strong>Payment:</strong> {billHeader.paymentType}
          </p>
        )}
      </div>
    </div>
  );
};

export default BillInfo;
