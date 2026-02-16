import React from 'react';

const BillControls = ({ taxRates, setTaxRates, hallmarking, setHallmarking, onSubmit, onPrint }) => {
  const inputStyle = {
    width: '100%',
    padding: '8px 12px',
    border: '1px solid #ddd',
    borderRadius: '4px',
    fontSize: '14px'
  };

  const buttonStyle = {
    padding: '8px 16px',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '14px'
  };

  return (
    <div className="print-hide controlStyle">
      {/* Tax Rate Controls */}
      <div style={{ alignItems: 'center', gap: '8px' }}>
        <label style={{ fontSize: '14px', fontWeight: 'bold' }}>CGST (%):</label>
        <input
          type="number"
          style={{ ...inputStyle, width: '80px' }}
          value={taxRates.cgst}
          onChange={(e) => setTaxRates(prev => ({ ...prev, cgst: parseFloat(e.target.value) || 0 }))}
          min="0"
          step="0.1"
        />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <label style={{ fontSize: '14px', fontWeight: 'bold' }}>SGST (%):</label>
        <input
          type="number"
          style={{ ...inputStyle, width: '80px' }}
          value={taxRates.sgst}
          onChange={(e) => setTaxRates(prev => ({ ...prev, sgst: parseFloat(e.target.value) || 0 }))}
          min="0"
          step="0.1"
        />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <label style={{ fontSize: '14px', fontWeight: 'bold' }}>IGST (%):</label>
        <input
          type="number"
          style={{ ...inputStyle, width: '80px' }}
          value={taxRates.igst}
          onChange={(e) => setTaxRates(prev => ({ ...prev, igst: parseFloat(e.target.value) || 0 }))}
          min="0"
          step="0.1"
        />
      </div>

      {/* Hallmarking Controls */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <label style={{ fontSize: '14px', fontWeight: 'bold' }}>Hallmark Rate (₹):</label>
        <input
          type="number"
          style={{ ...inputStyle, width: '80px' }}
          value={hallmarking.charges}
          onChange={(e) => setHallmarking(prev => ({ ...prev, charges: parseFloat(e.target.value) || 0 }))}
          min="0"
          step="0.01"
        />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <label style={{ fontSize: '14px', fontWeight: 'bold' }}>Pieces:</label>
        <input
          type="number"
          style={{ ...inputStyle, width: '80px' }}
          value={hallmarking.pieces}
          onChange={(e) => setHallmarking(prev => ({ ...prev, pieces: parseInt(e.target.value) || 0 }))}
          min="0"
          step="1"
        />
      </div>

      {/* Action Buttons */}
      <div style={{ display: 'flex', alignSelf: 'center', alignItems: 'right', gap: '8px' }}>
        <button
          style={{ 
            ...buttonStyle, 
            backgroundColor: '#ffc107', 
            color: 'black', 
            fontSize: '16px', 
            padding: '12px 24px' 
          }}
          onClick={onSubmit}
        >
          Submit Bill
        </button>
        <button
          style={{ 
            ...buttonStyle, 
            backgroundColor: '#007bff', 
            color: 'white', 
            fontSize: '16px', 
            padding: '12px 24px' 
          }}
          onClick={onPrint}
        >
          Print Bill
        </button>
      </div>
    </div>
  );
};

export default BillControls;
