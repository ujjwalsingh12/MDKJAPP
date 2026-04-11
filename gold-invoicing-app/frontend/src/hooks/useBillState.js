import { useState, useEffect } from 'react';
import { generateBillNumber, getCurrentDate, DEFAULT_ITEM, DEFAULT_TAX_RATES, DEFAULT_HALLMARKING } from '../constants/storeConfig';
import { fetchAll } from '../api';

// Parse the trailing numeric suffix from a bill_no like "RJ/25-26/042" → 42
// Returns null if no numeric suffix found.
const parseSeq = (billNo) => {
  if (!billNo) return null;
  const m = billNo.match(/\/(\d+)$/);
  return m ? parseInt(m[1], 10) : null;
};

const nextBillNumber = (lastBillNo) => {
  const prefix = generateBillNumber().replace(/\d+$/, '');  // e.g. "RJ/25-26/"
  if (!lastBillNo || !lastBillNo.startsWith(prefix)) return generateBillNumber();
  const seq = parseSeq(lastBillNo);
  if (seq === null) return generateBillNumber();
  return `${prefix}${String(seq + 1).padStart(3, '0')}`;
};

export const useBillState = (editData = null) => {
  const [billHeader, setBillHeader] = useState(() => {
    if (!editData) return {
      billNumber: generateBillNumber(),
      date: getCurrentDate(),
      customerName: '',
      customerPhone: '',
      customerAddress: '',
      customerEmail: '',
      customerGstin: '',
      customerCustId: '',
      paymentType: ''
    };
    return {
      billNumber: editData.bill_no,
      date: editData.dated ? editData.dated.slice(0, 10) : getCurrentDate(),
      customerName: editData.customerName || '',
      customerPhone: editData.customerPhone || '',
      customerAddress: editData.customerAddress || '',
      customerEmail: editData.customerEmail || '',
      customerGstin: editData.customerGstin || '',
      customerCustId: editData.cust_id || '',
      paymentType: editData.payment_type || ''
    };
  });

  // Auto-increment bill number from latest DB entry on mount (skip when editing)
  useEffect(() => {
    if (editData) return;
    console.debug('[useBillState] Fetching latest bill for auto-increment...');
    fetchAll('bill', { sort_by: 'id', sort_order: 'desc', page_size: 1 })
      .then((res) => {
        const last = (res.data || [])[0];
        console.debug('[useBillState] Latest bill from DB:', last);
        if (last?.bill_no) {
          const next = nextBillNumber(last.bill_no);
          console.debug('[useBillState] Auto-incremented bill number:', last.bill_no, '→', next);
          setBillHeader(prev => ({ ...prev, billNumber: next }));
        } else {
          console.debug('[useBillState] No existing bills found, using default:', generateBillNumber());
        }
      })
      .catch((err) => {
        console.warn('[useBillState] Failed to fetch latest bill, keeping default:', err);
      });
  }, []);

  const [items, setItems] = useState(() => {
    if (!editData) return [{ ...DEFAULT_ITEM, id: 1 }];
    return editData.items.map((item, idx) => ({
      id: idx + 1,
      description: item.description || '',
      hsnSac: item.hsn_sac || '',
      purity: item.purity || '',
      weight: parseFloat(item.weight) || 0,
      rate: parseFloat(item.rate) || 0,
      amount: parseFloat(item.amount) || 0,
      isEditing: false
    }));
  });

  const [taxRates, setTaxRates] = useState(() => {
    if (!editData) return DEFAULT_TAX_RATES;
    // cgst_rate / sgst_rate / igst_rate are now stored directly on each bill row
    const first = editData.items?.[0];
    if (!first) return DEFAULT_TAX_RATES;
    const round1 = (n) => Math.round(n * 10) / 10;
    return {
      cgst: round1(parseFloat(first.cgst_rate || 0)),
      sgst: round1(parseFloat(first.sgst_rate || 0)),
      igst: round1(parseFloat(first.igst_rate || 0))
    };
  });

  const [hallmarking, setHallmarking] = useState(() => {
    if (!editData) return DEFAULT_HALLMARKING;
    const hallmarkingTotal = parseFloat(editData.hallmarking) || 0;
    return {
      ...DEFAULT_HALLMARKING,
      charges: hallmarkingTotal > 0 ? hallmarkingTotal : DEFAULT_HALLMARKING.charges,
      pieces: hallmarkingTotal > 0 ? 1 : 0
    };
  });

  const [selectedRowIndex, setSelectedRowIndex] = useState(null);
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [isNewCustomer, setIsNewCustomer] = useState(false);

  return {
    billHeader,
    setBillHeader,
    items,
    setItems,
    taxRates,
    setTaxRates,
    hallmarking,
    setHallmarking,
    selectedRowIndex,
    setSelectedRowIndex,
    showCustomerDropdown,
    setShowCustomerDropdown,
    isNewCustomer,
    setIsNewCustomer
  };
};
