import { submitBill } from '../api';

export const useBillSubmit = (billHeader, items, taxRates, customers, totals) => {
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

  return { handleSubmitBill };
};
