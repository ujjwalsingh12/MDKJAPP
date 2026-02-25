import React, { useContext, useEffect } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { DarkModeContext } from '../DarkModeContext';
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
    const navigate = useNavigate();
    const location = useLocation();

    // Ctrl+1..9 to jump; Ctrl+Tab / Ctrl+Shift+Tab to cycle
    const navLinks = [
        { to: '/', label: 'Entry Dashboard' },   // Ctrl+1
        { to: '/view/journal', label: 'View Journal' }, // Ctrl+2
        { to: '/view/bill', label: 'View Bills' },      // Ctrl+3
        { to: '/view/stock', label: 'View Stock' },     // Ctrl+4
        { to: '/create-bill', label: 'Create Bill' },   // Ctrl+5
        { to: '/accounts', label: 'Accounts' },         // Ctrl+6
        { to: '/create-customer', label: 'New Customer' }, // Ctrl+7
        { to: '/view/Summary', label: 'Summary' },      // Ctrl+8
        { to: '/custom-view', label: 'Custom View' },   // Ctrl+9
    ];

    useEffect(() => {
        const onKeyDown = (e) => {
            // Don't fire while typing in inputs/textareas
            const tag = (e.target?.tagName || '').toLowerCase();
            const isTypingTarget =
                tag === 'input' || tag === 'textarea' || e.target?.isContentEditable;
            if (isTypingTarget) return;

            // Ctrl+1..9 → jump directly to nav item
            // (on Mac, Ctrl+num is safe; Cmd+num is owned by browser tab bar)
            if (e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey && /^[1-9]$/.test(e.key)) {
                const idx = Number(e.key) - 1;
                const route = navLinks[idx]?.to;
                if (!route) return;
                e.preventDefault();
                navigate(route);
                return;
            }

            // Ctrl+Tab → cycle forward through nav items
            // Ctrl+Shift+Tab → cycle backward
            if (e.ctrlKey && e.key === 'Tab') {
                e.preventDefault();
                const currentIdx = navLinks.findIndex(l => l.to === location.pathname);
                const base = currentIdx === -1 ? 0 : currentIdx;
                const next = e.shiftKey
                    ? (base - 1 + navLinks.length) % navLinks.length
                    : (base + 1) % navLinks.length;
                navigate(navLinks[next].to);
            }
        };

        window.addEventListener('keydown', onKeyDown, { capture: true });
        return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
    }, [navigate, navLinks, location.pathname]);

    return (
        <nav
            className={`navbar navbar-expand-lg ${darkMode ? 'navbar-dark bg-dark ms-auto' : 'navbar-light bg-light ms-auto'
                }`}
        >
            <div className="container-fluid">
                <span className="navbar-brand fw-bold fs-4">MDKJ Invoicing App</span>

                <button className="btn btn-outline-secondary ms-auto" onClick={toggleDarkMode}>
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