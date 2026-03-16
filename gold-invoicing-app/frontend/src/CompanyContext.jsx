import React, { createContext, useContext } from 'react';
import { COMPANIES, DEFAULT_COMPANY } from './constants/companies';

export const CompanyContext = createContext(null);

export function CompanyProvider({ children }) {
    const key     = localStorage.getItem('activeCompany') || DEFAULT_COMPANY;
    const company = COMPANIES[key] || COMPANIES[DEFAULT_COMPANY];

    const switchCompany = (newKey) => {
        if (!COMPANIES[newKey] || newKey === key) return;
        localStorage.setItem('activeCompany', newKey);
        window.location.reload();
    };

    return (
        <CompanyContext.Provider value={{ company, companyKey: key, switchCompany, COMPANIES }}>
            {children}
        </CompanyContext.Provider>
    );
}

export const useCompany = () => useContext(CompanyContext);
