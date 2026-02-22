import React, { useContext, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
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

    const navLinks = [
        { to: '/', label: 'Entry Dashboard' }, // Cmd/Ctrl + Shift + 1
        { to: '/view/journal', label: 'View Journal' }, // 2
        { to: '/view/bill', label: 'View Bills' }, // 3
        { to: '/view/stock', label: 'View Stock' }, // 4
        { to: '/create-bill', label: 'Create Bill' }, // 5
        { to: '/accounts', label: 'Accounts' }, // 6
        { to: '/create-customer', label: 'New Customer' }, // 7
        { to: '/view/Summary', label: 'Summary' }, // 8
        { to: '/custom-view', label: 'Custom View' }, // 9
    ];

    useEffect(() => {
        const onKeyDown = (e) => {
            // Avoid triggering while typing
            const tag = (e.target?.tagName || '').toLowerCase();
            const isTypingTarget =
                tag === 'input' || tag === 'textarea' || e.target?.isContentEditable;

            if (isTypingTarget) return;

            const isMac = navigator.platform.toLowerCase().includes('mac');

            // ✅ Mac: Cmd + Shift + number
            // ✅ Windows/Linux: Ctrl + Shift + number
            const modifierPressed = isMac ? e.ctrlKey : e.ctrlKey;

            if (!modifierPressed || !e.shiftKey) return;

            // ignore if Alt is pressed
            if (e.altKey) return;

            const key = e.key; // "1".."9"
            if (!/^[1-9]$/.test(key)) return;

            const idx = Number(key) - 1;
            const route = navLinks[idx]?.to;
            if (!route) return;

            e.preventDefault();
            navigate(route);
        };

        window.addEventListener('keydown', onKeyDown, { capture: true });
        return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
    }, [navigate, navLinks]);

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