import { COMPANIES, DEFAULT_COMPANY } from './companies';

const _key = localStorage.getItem('activeCompany') || DEFAULT_COMPANY;
const _co  = COMPANIES[_key] || COMPANIES[DEFAULT_COMPANY];

export const storeInfo = {
    storeName:       _co.storeName,
    storeAddress:    _co.address,
    phone:           _co.phone,
    email:           _co.email,
    gstin:           _co.gstin,
    thankYouMessage: _co.thankYou,
};

export const generateBillNumber = () => {
    const y  = new Date().getFullYear();
    const yy = y.toString().slice(-2);
    const py = (parseInt(yy) - 1).toString().padStart(2, '0');
    return `${_co.billPrefix}/${py}-${yy}/001`;
};

export const getCurrentDate = () => new Date().toISOString().split('T')[0];

export const DEFAULT_TAX_RATES = {
    cgst: 1.5,
    sgst: 1.5,
    igst: 0,
};

export const DEFAULT_HALLMARKING = {
    charges: 45.00,
    pieces: 0,
    cgst: 9.0,
    sgst: 9.0,
};

export const DEFAULT_ITEM = {
    id: null,
    description: _co.defaults.description,
    hsnSac: '711790',
    purity: _co.defaults.purity,
    weight: 1,
    rate: '',
    amount: 0,
    isEditing: true,
};
