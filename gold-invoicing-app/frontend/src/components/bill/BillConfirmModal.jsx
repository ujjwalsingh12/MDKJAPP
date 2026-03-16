import React from 'react';
import { useCompany } from '../../CompanyContext';

const fmt = (n) =>
  Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const BillConfirmModal = ({ billHeader, items, taxRates, hallmarking, calculations, onConfirm, onCancel }) => {
  const { company } = useCompany();
  const showPurity = company.features.showPurity;

  return (
    <div className="bill-confirm-overlay" onClick={onCancel}>
      <div className="bill-confirm-modal" onClick={(e) => e.stopPropagation()}>

        {/* Header */}
        <div className="bill-confirm-modal__header">
          <h3 className="bill-confirm-modal__title">Confirm Bill Submission</h3>
          <button className="bill-confirm-modal__close" onClick={onCancel}>✕</button>
        </div>

        {/* Scrollable body */}
        <div className="bill-confirm-modal__body">

          {/* Bill details */}
          <div className="bill-confirm-modal__section">
            <div className="bill-confirm-modal__section-title">Bill Details</div>
            <div className="bill-confirm-modal__row">
              <span>Bill No.</span><span>{billHeader.billNumber}</span>
            </div>
            <div className="bill-confirm-modal__row">
              <span>Date</span><span>{billHeader.date}</span>
            </div>
          </div>

          {/* Customer */}
          <div className="bill-confirm-modal__section">
            <div className="bill-confirm-modal__section-title">Customer</div>
            <div className="bill-confirm-modal__row">
              <span>Name</span><span>{billHeader.customerName || '—'}</span>
            </div>
            <div className="bill-confirm-modal__row">
              <span>Phone</span><span>{billHeader.customerPhone || '—'}</span>
            </div>
            {billHeader.customerAddress && (
              <div className="bill-confirm-modal__row">
                <span>Address</span><span>{billHeader.customerAddress}</span>
              </div>
            )}
            {billHeader.customerGstin && (
              <div className="bill-confirm-modal__row">
                <span>GSTIN</span><span>{billHeader.customerGstin}</span>
              </div>
            )}
            <div className="bill-confirm-modal__row">
              <span>Cust ID</span>
              <span style={{ fontFamily: 'monospace', fontSize: '12px' }}>{billHeader.customerCustId}</span>
            </div>
          </div>

          {/* Items */}
          <div className="bill-confirm-modal__section">
            <div className="bill-confirm-modal__section-title">Items ({items.length})</div>
            <table className="bill-confirm-modal__table">
              <thead>
                <tr>
                  <th>#</th>
                  <th style={{ textAlign: 'left' }}>Description</th>
                  <th>HSN</th>
                  {showPurity && <th>Purity</th>}
                  <th>Wt (g)</th>
                  <th>Rate (₹)</th>
                  <th>Amount (₹)</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, idx) => (
                  <tr key={item.id}>
                    <td>{idx + 1}</td>
                    <td style={{ textAlign: 'left' }}>{item.description || '—'}</td>
                    <td>{item.hsnSac || '—'}</td>
                    {showPurity && <td>{item.purity || '—'}</td>}
                    <td>{Number(item.weight).toFixed(3)}</td>
                    <td>{fmt(item.rate)}</td>
                    <td>{fmt(item.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="bill-confirm-modal__section">
            <div className="bill-confirm-modal__section-title">Totals</div>
            <div className="bill-confirm-modal__row">
              <span>Taxable Amount</span><span>₹{fmt(calculations.totalTaxable)}</span>
            </div>
            {taxRates.cgst > 0 && (
              <div className="bill-confirm-modal__row">
                <span>CGST ({taxRates.cgst}%)</span><span>₹{fmt(calculations.cgstAmount)}</span>
              </div>
            )}
            {taxRates.sgst > 0 && (
              <div className="bill-confirm-modal__row">
                <span>SGST ({taxRates.sgst}%)</span><span>₹{fmt(calculations.sgstAmount)}</span>
              </div>
            )}
            {taxRates.igst > 0 && (
              <div className="bill-confirm-modal__row">
                <span>IGST ({taxRates.igst}%)</span><span>₹{fmt(calculations.igstAmount)}</span>
              </div>
            )}
            {parseFloat(calculations.hallmarkingTotal) > 0 && (
              <div className="bill-confirm-modal__row">
                <span>Hallmarking ({hallmarking.pieces} pc)</span>
                <span>₹{fmt(calculations.hallmarkingTotal)}</span>
              </div>
            )}
            {parseFloat(calculations.roundOff) !== 0 && (
              <div className="bill-confirm-modal__row">
                <span>Round Off</span><span>₹{fmt(calculations.roundOff)}</span>
              </div>
            )}
            <div className="bill-confirm-modal__row bill-confirm-modal__row--grand">
              <span>Grand Total</span><span>₹{fmt(calculations.grandTotal)}</span>
            </div>
            <div className="bill-confirm-modal__row" style={{ fontSize: '11px', paddingTop: '2px' }}>
              <span>In Words</span>
              <span style={{ fontStyle: 'italic', textAlign: 'right' }}>{calculations.grandTotalWords}</span>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="bill-confirm-modal__footer">
          <button className="bill-confirm-modal__btn bill-confirm-modal__btn--cancel" onClick={onCancel}>
            Cancel
          </button>
          <button className="bill-confirm-modal__btn bill-confirm-modal__btn--confirm" onClick={onConfirm}>
            Confirm &amp; Submit
          </button>
        </div>

      </div>
    </div>
  );
};

export default BillConfirmModal;
