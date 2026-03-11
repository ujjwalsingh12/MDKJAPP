import React, { useState } from 'react';

const BillControls = ({ taxRates, setTaxRates, hallmarking, setHallmarking, onSubmit, onPrint }) => {
  const [reverseInput, setReverseInput] = useState('');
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

      {/* Reverse Tax Calculator */}
      {(() => {
        const target = parseFloat(reverseInput);
        const hallmarkingWithTax =
          hallmarking.charges *
          hallmarking.pieces *
          (1 + hallmarking.cgst / 100 + hallmarking.sgst / 100);
        const taxMultiplier =
          1 + taxRates.cgst / 100 + taxRates.sgst / 100 + taxRates.igst / 100;
        const preTax =
          !isNaN(target) && target > 0
            ? (target - hallmarkingWithTax) / taxMultiplier
            : null;

        return (
          <div style={{
            border: '1.5px dashed #aaa',
            borderRadius: '6px',
            padding: '10px 14px',
            background: '#fffbe6',
            minWidth: '180px'
          }}>
            <div style={{ fontSize: '12px', fontWeight: 'bold', marginBottom: '6px', color: '#555', letterSpacing: '0.03em' }}>
              REVERSE CALC
            </div>
            <label style={{ fontSize: '12px', color: '#666' }}>Grand Total →</label>
            <input
              type="number"
              placeholder="Enter grand total"
              value={reverseInput}
              onChange={e => setReverseInput(e.target.value)}
              style={{
                ...inputStyle,
                width: '100%',
                marginTop: '4px',
                marginBottom: '6px',
                fontSize: '13px'
              }}
            />
            {preTax !== null && (
              <div style={{ fontSize: '13px', color: '#333' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#666' }}>Pre-tax amount:</span>
                  <span style={{ fontWeight: 'bold', color: '#1a6e2e' }}>
                    ₹{preTax.toFixed(2)}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#888', marginTop: '2px' }}>
                  <span>Tax ({taxRates.cgst + taxRates.sgst + taxRates.igst}%):</span>
                  <span>₹{(target - hallmarkingWithTax - preTax).toFixed(2)}</span>
                </div>
                {hallmarkingWithTax > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#888' }}>
                    <span>Hallmarking:</span>
                    <span>₹{hallmarkingWithTax.toFixed(2)}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()}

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
