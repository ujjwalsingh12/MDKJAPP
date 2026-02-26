import React from 'react';

const BillFooter = ({ calculations, storeInfo }) => {
  return (
    <div className="bottom-fixed">
      <div className="amount-in-words">
        <strong>Amount in word(s):</strong><br />
        <span style={{ fontSize: '16px', fontWeight: 'bold', color: '#333' }}>
          {calculations.grandTotalWords}
        </span>
      </div>

      {/* Thank you message */}
      <div style={{ textAlign: 'center', marginTop: '40px', color: '#666' }}>
        <p style={{ margin: 0, fontSize: '16px' }}>
          {storeInfo.thankYouMessage}
        </p>
        <p style={{ margin: 20, fontSize: '11px' }}>
          This is a computer generated bill
        </p>
      </div>
    </div>
  );
};

export default BillFooter;
