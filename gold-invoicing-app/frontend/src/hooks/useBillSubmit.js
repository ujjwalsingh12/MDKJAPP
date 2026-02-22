import { addRecord, submitBill } from '../api';

export const useBillSubmit = (billHeader, items, taxRates, customers, totals, isNewCustomer) => {
  const handleSubmitBill = async () => {
    // If user toggled "create new customer" and a GSTIN was provided, create customer first.
    // GSTIN is required since it's the customer_details PK.
    if (isNewCustomer && billHeader.customerGstin) {
      try {
        await addRecord('customer_details', {
          name: billHeader.customerName,
          phone: billHeader.customerPhone,
          address: billHeader.customerAddress,
          email: billHeader.customerEmail,
          gstin: billHeader.customerGstin
        });
      } catch (err) {
        console.error('Error creating customer:', err);
        alert('Failed to create new customer. Bill not submitted.');
        return;
      }
    }

    // Convert all string amounts to numbers (toFixed(2) returns strings)
    const numTotals = {
      cgstAmount:      parseFloat(totals.cgstAmount)      || 0,
      sgstAmount:      parseFloat(totals.sgstAmount)      || 0,
      igstAmount:      parseFloat(totals.igstAmount)      || 0,
      grandTotal:      parseFloat(totals.grandTotal)      || 0,
      hallmarkingTotal: parseFloat(totals.hallmarkingTotal) || 0,
    };

    try {
      const response = await submitBill(billHeader, items, numTotals);
      if (response.data?.status === 'success') {
        alert('Bill submitted successfully.');
      } else {
        alert(`Bill submission failed: ${response.data?.message || 'Unknown error'}`);
      }
    } catch (err) {
      console.error('Error submitting bill:', err);
      const msg = err.response?.data?.message || err.message || 'Unknown error';
      alert(`Failed to submit bill: ${msg}`);
    }
  };

  return { handleSubmitBill };
};
