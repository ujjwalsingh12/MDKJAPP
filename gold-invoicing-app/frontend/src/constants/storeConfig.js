// Store configuration — all values come from the active .env.COMPANY file.
// Switch companies with: ./switch.sh rajsi  or  ./switch.sh mdkj

const BILL_PREFIX = import.meta.env.VITE_STORE_BILL_PREFIX || 'INV';

export const storeInfo = {
  storeName:       import.meta.env.VITE_STORE_NAME     || 'My Store',
  storeAddress:    import.meta.env.VITE_STORE_ADDRESS  || '',
  phone:           import.meta.env.VITE_STORE_PHONE    || '',
  email:           import.meta.env.VITE_STORE_EMAIL    || '',
  gstin:           import.meta.env.VITE_STORE_GSTIN    || '',
  thankYouMessage: import.meta.env.VITE_STORE_THANKYOU || 'Thank you for your business!',
};

export const DEFAULT_TAX_RATES = {
  cgst: 1.5,
  sgst: 1.5,
  igst: 0
};

export const DEFAULT_HALLMARKING = {
  charges: 45.00,
  pieces: 0,
  cgst: 9.0,
  sgst: 9.0
};

export const DEFAULT_ITEM = {
  id: null,
  description: 'Imitation Jewellery / ',
  hsnSac: '711790',
  purity: '18 CT',
  weight: 1,
  rate: "",
  amount: 0,
  isEditing: true
};

export const generateBillNumber = () => {
  const currentYear = new Date().getFullYear();
  const lastTwoDigits = currentYear.toString().slice(-2);
  const prevYear = (parseInt(lastTwoDigits) - 1).toString().padStart(2, '0');
  return `${BILL_PREFIX}/${prevYear}-${lastTwoDigits}/001`;
};

export const getCurrentDate = () => {
  return new Date().toISOString().split('T')[0];
};
