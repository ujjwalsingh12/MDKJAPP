import { useState } from 'react';
import { submitBill, insertUnifiedEntry } from '../api';

export const useBillSubmit = (billHeader, items, taxRates, customers, totals) => {
  const [submittedBill,    setSubmittedBill]    = useState(null);
  const [hasBeenSubmitted, setHasBeenSubmitted] = useState(false);
  const [deducting,        setDeducting]        = useState(false);

  const handleSubmitBill = async () => {
    console.group('[useBillSubmit] handleSubmitBill called');
    console.debug('billHeader:', billHeader);
    console.debug('items:', items);
    console.debug('totals (raw):', totals);

    // Guard: customer must be created or selected before submitting
    if (!billHeader.customerCustId) {
      alert('Please create or select a customer before submitting the bill.');
      console.warn('[useBillSubmit] Blocked: no customerCustId set');
      console.groupEnd();
      return;
    }

    const numTotals = {
      cgstAmount:       parseFloat(totals.cgstAmount)       || 0,
      sgstAmount:       parseFloat(totals.sgstAmount)       || 0,
      igstAmount:       parseFloat(totals.igstAmount)       || 0,
      grandTotal:       parseFloat(totals.grandTotal)       || 0,
      hallmarkingTotal: parseFloat(totals.hallmarkingTotal) || 0,
    };
    console.debug('[useBillSubmit] numTotals:', numTotals);
    console.debug('[useBillSubmit] Full POST payload:', { bill_header: billHeader, items, totals: numTotals });

    try {
      const response = await submitBill(billHeader, items, numTotals);
      console.debug('[useBillSubmit] submitBill response:', response.data);
      if (response.data?.status === 'success') {
        alert('Bill submitted successfully.');
        setHasBeenSubmitted(true);
        // Snapshot bill for the optional stock-deduction step
        setSubmittedBill({
          billNumber: billHeader.billNumber,
          custId:     billHeader.customerCustId,
          dated:      billHeader.date,
          items:      items.map(i => ({
            purity: (i.purity || '').trim(),
            weight: parseFloat(i.weight) || 0,
          })),
        });
      } else {
        console.error('[useBillSubmit] Server returned failure:', response.data);
        alert(`Bill submission failed: ${response.data?.message || 'Unknown error'}`);
      }
    } catch (err) {
      console.error('[useBillSubmit] Network/server error:', err.response?.data || err.message);
      const msg = err.response?.data?.message || err.message || 'Unknown error';
      alert(`Failed to submit bill: ${msg}`);
    }
    console.groupEnd();
  };

  // Deduct sold items from stock — one stock-out entry per purity.
  // is_debit=false → trg_stock_summary reduces total_weight, leaves avg_rate unchanged (correct WAC rule).
  const handleDeductStock = async () => {
    if (!submittedBill) return;

    // Group items by purity, sum weights
    const purityMap = {};
    for (const item of submittedBill.items) {
      if (!item.purity || item.weight <= 0) continue;
      purityMap[item.purity] = (purityMap[item.purity] || 0) + item.weight;
    }

    const entries = Object.entries(purityMap);
    if (entries.length === 0) {
      alert('No items with valid purity and weight found in this bill.');
      return;
    }

    const confirmed = window.confirm(
      `Deduct from stock for bill ${submittedBill.billNumber}:\n\n` +
      entries.map(([p, w]) => `  ${p}: ${w.toFixed(3)} g`).join('\n') +
      `\n\nThis reduces each purity's weight in stock_summary.\nWAC (avg_rate) stays unchanged — correct per WAC rules.\n\nContinue?`
    );
    if (!confirmed) return;

    setDeducting(true);
    try {
      for (const [purity, weight] of entries) {
        await insertUnifiedEntry({
          entry_type:  'stock',
          cust_id:     submittedBill.custId || null,
          is_debit:    false,   // false = consuming/selling from stock
          dated:       submittedBill.dated,
          bank:        false,
          purity,
          weight,
          rate:        0,
          amount:      0,
          description: `Stock deduction for bill ${submittedBill.billNumber}`,
        });
      }
      alert('Stock deducted. stock_summary WAC updated.');
      setSubmittedBill(null);
    } catch (err) {
      console.error('[useBillSubmit] Stock deduction failed:', err.response?.data || err.message);
      const msg = err.response?.data?.message || err.message || 'Unknown error';
      alert(`Stock deduction failed: ${msg}`);
    } finally {
      setDeducting(false);
    }
  };

  return {
    handleSubmitBill,
    hasBeenSubmitted,
    submittedBill,
    handleDeductStock,
    deducting,
    clearSubmittedBill: () => setSubmittedBill(null),
  };
};
