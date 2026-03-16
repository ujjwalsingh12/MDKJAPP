import React, { useContext, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { DarkModeContext } from '../DarkModeContext';
import { useCompany } from '../CompanyContext';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';
import './NavBar.css';

function NavItem({ to, label }) {
    return (
        <NavLink
            to={to}
            className={({ isActive }) =>
                isActive
                    ? 'nav-item active fw-bold btn btn-primary d-block fs-6'
                    : 'nav-item btn fs-6'
            }
            style={({ isActive }) => (isActive ? { borderRadius: '5px' } : {})}
        >
            {label}
        </NavLink>
    );
}

export default function NavBar() {
    const { darkMode, toggleDarkMode } = useContext(DarkModeContext);
    const { company, companyKey, switchCompany, COMPANIES } = useCompany();
    const navigate = useNavigate();

    // Alt+1..9 to jump to nav item (Alt is safe on all browsers/OS)
    const navLinks = [
        { to: '/', label: 'Entry Dashboard' },          // Alt+1
        { to: '/view/journal', label: 'View Journal' }, // Alt+2
        { to: '/view/bill', label: 'View Bills' },      // Alt+3
        { to: '/view/stock', label: 'View Stock' },     // Alt+4
        { to: '/create-bill', label: 'Create Bill' },   // Alt+5
        { to: '/accounts', label: 'Accounts' },         // Alt+6
        { to: '/create-customer', label: 'New Customer' }, // Alt+7
        { to: '/view/summary', label: 'Summary' },      // Alt+8
        { to: '/custom-view', label: 'Custom View' },   // Alt+9
    ];

    useEffect(() => {
        const onKeyDown = (e) => {
            const tag = (e.target?.tagName || '').toLowerCase();
            const isTypingTarget =
                tag === 'input' || tag === 'textarea' || e.target?.isContentEditable;
            if (isTypingTarget) return;

            if (e.altKey && !e.ctrlKey && !e.metaKey && /^[1-9]$/.test(e.key)) {
                const idx = Number(e.key) - 1;
                const route = navLinks[idx]?.to;
                if (!route) return;
                e.preventDefault();
                navigate(route);
            }
        };

        window.addEventListener('keydown', onKeyDown, { capture: true });
        return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
    }, [navigate, navLinks]);

    return (
        <nav
            className={`navbar navbar-expand-lg ${darkMode ? 'navbar-dark bg-dark ms-auto' : 'navbar-light bg-light ms-auto'}`}
        >
            <div className="container-fluid">
                <span className="navbar-brand fw-bold fs-5">{company.label}</span>

                {/* Company toggle pill */}
                <div className="company-toggle">
                    {Object.values(COMPANIES).map(c => (
                        <button
                            key={c.key}
                            className={`company-toggle__btn${companyKey === c.key ? ' company-toggle__btn--active' : ''}`}
                            onClick={() => switchCompany(c.key)}
                            title={c.label}
                        >
                            {c.key.toUpperCase()}
                        </button>
                    ))}
                </div>

                <button className="btn btn-outline-secondary" onClick={toggleDarkMode}>
                    {darkMode ? '🌞' : '🌙'}
                </button>

                <button
                    className="navbar-toggler"
                    type="button"
                    data-bs-toggle="collapse"
                    data-bs-target="#navbarNav"
                    aria-controls="navbarNav"
                    aria-expanded="false"
                    aria-label="Toggle navigation"
                >
                    <span className="navbar-toggler-icon"></span>
                </button>

                <div className="collapse navbar-collapse" id="navbarNav">
                    <ul className="navbar-nav">
                        {navLinks.map((link, index) => (
                            <NavItem key={index} to={link.to} label={link.label} />
                        ))}
                    </ul>
                </div>
            </div>
        </nav>
    );
}
