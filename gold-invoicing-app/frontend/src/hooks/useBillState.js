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

export const useBillState = () => {
  const [billHeader, setBillHeader] = useState({
    billNumber: generateBillNumber(),
    date: getCurrentDate(),
    customerName: '',
    customerPhone: '',
    customerAddress: '',
    customerEmail: '',
    customerGstin: '',
    customerCustId: ''
  });

  // Auto-increment bill number from latest DB entry on mount
  useEffect(() => {
    fetchAll('bill', { sort_by: 'id', sort_order: 'desc', page_size: 1 })
      .then((res) => {
        const last = (res.data || [])[0];
        if (last?.bill_no) {
          setBillHeader(prev => ({ ...prev, billNumber: nextBillNumber(last.bill_no) }));
        }
      })
      .catch(() => { /* keep default if fetch fails */ });
  }, []);

  const [items, setItems] = useState([
    {
      ...DEFAULT_ITEM,
      id: 1
    }
  ]);

  const [taxRates, setTaxRates] = useState(DEFAULT_TAX_RATES);

  const [hallmarking, setHallmarking] = useState(DEFAULT_HALLMARKING);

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
