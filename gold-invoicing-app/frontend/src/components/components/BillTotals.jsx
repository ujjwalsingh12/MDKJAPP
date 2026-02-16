import React from 'react';
import { formatCurrency } from '../utils/calculations';

const BillTotals = ({ calculations, taxRates, hallmarking }) => {
  return (
    <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'flex-start', gap: '20px' }}>
      <div style={{ flexGrow: 1 }}>
        <p></p>
      </div>

      <div className="bill-totals-container">
        <table className="bill-totals-table">
          <tbody>
            <tr>
              <td className="bill-totals-label bold-cell">Total Taxable</td>
              <td className="bill-totals-value bold-cell right-align">
                ₹{formatCurrency(calculations.totalTaxable)}
              </td>
            </tr>
            
            <tr>
              <td className="bill-totals-label">CGST {taxRates.cgst}%</td>
              <td className="bill-totals-value right-align">
                ₹{formatCurrency(calculations.cgstAmount)}
              </td>
            </tr>
            
            <tr>
              <td className="bill-totals-label">SGST {taxRates.sgst}%</td>
              <td className="bill-totals-value right-align">
                ₹{formatCurrency(calculations.sgstAmount)}
              </td>
            </tr>
            
            <tr>
              <td className="bill-totals-label">IGST {taxRates.igst}%</td>
              <td className="bill-totals-value right-align">
                ₹{formatCurrency(calculations.igstAmount)}
              </td>
            </tr>

            {hallmarking.pieces > 0 && (
              <>
                <tr>
                  <td className="bill-totals-label">Hallmarking Charges</td>
                  <td className="bill-totals-value right-align">
                    ₹{formatCurrency(calculations.hallmarkingTotal)}
                  </td>
                </tr>
                
                <tr>
                  <td className="bill-totals-label indent">CGST {hallmarking.cgst}%</td>
                  <td className="bill-totals-value right-align">
                    ₹{formatCurrency(calculations.hallmarkingCgstAmount)}
                  </td>
                </tr>
                
                <tr>
                  <td className="bill-totals-label indent">SGST {hallmarking.sgst}%</td>
                  <td className="bill-totals-value right-align">
                    ₹{formatCurrency(calculations.hallmarkingSgstAmount)}
                  </td>
                </tr>
                
                <tr>
                  <td className="bill-totals-label indent">IGST 0.0%</td>
                  <td className="bill-totals-value right-align">₹0.00</td>
                </tr>
                
                <tr>
                  <td className="bill-totals-label">Round off</td>
                  <td className="bill-totals-value right-align">
                    {parseFloat(calculations.roundOff) >= 0 ? '+' : ''}₹{calculations.roundOff}
                  </td>
                </tr>
              </>
            )}

            <tr>
              <td className="grand-total-label">Grand Total</td>
              <td className="grand-total-value right-align">
                ₹{formatCurrency(calculations.grandTotal)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default BillTotals;
