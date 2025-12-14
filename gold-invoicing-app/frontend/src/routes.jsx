import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';

import 'bootstrap/dist/css/bootstrap.min.css';

import NavBar from './components/NavBar';

import Dashboard from './pages/Dashboard';
import Stock from './pages/Stock';
import Bill from './pages/Bill';
import Journal from './pages/Journal';
import CreateBill from './components/CreateBill';
import ReceiptPage from './components/ReceiptPage';
import EntryDashboard from './pages/EntryDashboard';
import Accounts from './pages/Accounts';
import Summary from './components/Summary';
import CreateCustomerPage from './pages/CreateCustomerPage';

const AppRoutes = () => (
    <Router>
        <NavBar />
        <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/view/stock" element={<Stock />} />
            <Route path="/view/bill" element={<Bill />} />
            <Route path="/view/journal" element={<Journal />} />
            <Route path="/create-bill" element={<CreateBill />} />
            <Route path="/receipt-page" element={<ReceiptPage />} />
            <Route path="/entry-dashboard" element={<EntryDashboard />} />
            <Route path="/accounts" element={<Accounts />} />
            <Route path="/create-customer" element={<CreateCustomerPage />} />
            <Route path="/view/summary" element={<Summary />} />
        </Routes>
    </Router>
);

export default AppRoutes;