import React from 'react';

const UsageInstructions = () => {
  return (
    <div
      className="print-hide"
      style={{
        marginTop: '20px',
        padding: '20px',
        backgroundColor: '#e3f2fd',
        borderRadius: '8px',
        border: '1px solid #2196f3'
      }}
    >
      <h3 style={{ margin: '0 0 15px 0', color: '#1976d2' }}>How to use:</h3>
      <ul style={{ margin: 0, paddingLeft: '20px', color: '#333', lineHeight: '1.6' }}>
        <li>Search for existing customers or enter new customer details manually</li>
        <li>Click on customer name in dropdown to auto-fill their information</li>
        <li>Click on any item cell to edit it directly</li>
        <li>Weight and Rate will auto-calculate Amount when changed</li>
        <li>Use Tab to move between fields, Enter to save</li>
        <li>Adjust tax rates and hallmarking charges as needed</li>
        <li>Print the final bill when ready</li>
      </ul>
    </div>
  );
};

export default UsageInstructions;
