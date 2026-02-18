import { addRecord, insertUnifiedEntry } from '../api';

export const useBillSubmit = (billHeader, items, taxRates, customers, totals) => {
  const handleSubmitBill = async () => {
    // Validation - check if customer exists
    const customerExists = customers.some(
      customer => customer.gstin === billHeader.customerGstin
    );

    // If customer doesn't exist but GSTIN is provided, ask to create
    if (!customerExists && billHeader.customerGstin) {
      const confirmCreate = window.confirm(
        'The GSTIN provided does not exist in the database. Do you want to create a new customer?'
      );

      if (!confirmCreate) return;

      try {
        await addRecord('customer_details', {
          name: billHeader.customerName,
          phone: billHeader.customerPhone,
          address: billHeader.customerAddress,
          email: billHeader.customerEmail,
          gstin: billHeader.customerGstin
        });
        alert('New customer created successfully.');
      } catch (err) {
        console.error('Error creating customer:', err);
        alert('Failed to create new customer.');
        return;
      }
    }

    // Prepare bill data using pre-computed totals
    const billData = {
      entry_type: 'bill',
      gstin: billHeader.customerGstin || null,
      dated: billHeader.date,
      bank: false,
      bill_no: billHeader.billNumber || 'N/A',
      wt: items[0]?.weight,
      rate: items[0]?.rate,
      cgst: totals.cgstAmount,
      sgst: totals.sgstAmount,
      igst: totals.igstAmount,
      weight: items[0]?.weight,
      cash_amount: totals.grandTotal,
      is_debit: true
    };

    try {
      console.log('Submitting bill data:', billData);
      await insertUnifiedEntry(billData);
      alert('Bill submitted successfully.');
    } catch (err) {
      console.error('Error submitting bill:', err);
      alert('Failed to submit bill.');
    }
  };

  return { handleSubmitBill };
};
