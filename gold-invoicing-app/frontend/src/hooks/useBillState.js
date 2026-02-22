import { useState } from 'react';
import { generateBillNumber, getCurrentDate, DEFAULT_ITEM, DEFAULT_TAX_RATES, DEFAULT_HALLMARKING } from '../constants/storeConfig';

export const useBillState = () => {
  const [billHeader, setBillHeader] = useState({
    billNumber: generateBillNumber(),
    date: getCurrentDate(),
    customerName: '',
    customerPhone: '',
    customerAddress: '',
    customerEmail: '',
    customerGstin: ''
  });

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
