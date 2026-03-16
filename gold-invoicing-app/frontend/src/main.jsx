import React from 'react';
import ReactDOM from 'react-dom/client';
import AppRoutes from './routes';
import { DarkModeProvider } from './DarkModeContext';
import { CompanyProvider } from './CompanyContext';
import { COMPANIES, DEFAULT_COMPANY } from './constants/companies';

// Apply company accent CSS vars and browser tab title before first paint
// so there is no flash of the wrong colour on load.
const _key = localStorage.getItem('activeCompany') || DEFAULT_COMPANY;
const _co  = COMPANIES[_key] || COMPANIES[DEFAULT_COMPANY];
document.documentElement.style.setProperty('--company-accent',       _co.accent);
document.documentElement.style.setProperty('--company-accent-light', _co.accentLight);
document.title = `${_co.label} — Invoicing`;

ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        <CompanyProvider>
            <DarkModeProvider>
                <AppRoutes />
            </DarkModeProvider>
        </CompanyProvider>
    </React.StrictMode>
);
