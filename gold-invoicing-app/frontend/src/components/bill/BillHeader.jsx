import React from 'react';

const BillHeader = ({ storeInfo }) => {
  return (
    <div className="bill-header">
      <h1 className="bill-title">TAX INVOICE</h1>
      <h2 className="bill-subtitle">{storeInfo.storeName}</h2>
      <div className="bill-store-address">
        {storeInfo.storeAddress.split('|').map((line, i) => (
          <p key={i} className="bill-store-address-line">{line}</p>
        ))}
      </div>
      <p className="bill-store-contact">
        Phone: {storeInfo.phone} | Email: {storeInfo.email} | GSTIN: {storeInfo.gstin}
      </p>
    </div>
  );
};

export default BillHeader;
