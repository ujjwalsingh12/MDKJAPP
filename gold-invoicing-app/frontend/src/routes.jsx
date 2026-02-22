import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';

import 'bootstrap/dist/css/bootstrap.min.css';

import NavBar from './components/NavBar';

import Stock from './pages/Stock';
import Bill from './pages/Bill';
import Journal from './pages/Journal';
import CreateBill from './components/CreateBill';
import EntryDashboard from './pages/EntryDashboard';
import Accounts from './pages/Accounts';
import Summary from './components/Summary';
import CreateCustomerPage from './pages/CreateCustomerPage';
import CustomView from './pages/CustomView';

const AppRoutes = () => (
    <Router>
        <NavBar />
        <Routes>
            <Route path="/" element={<EntryDashboard />} />
            <Route path="/view/stock" element={<Stock />} />
            <Route path="/view/bill" element={<Bill />} />
            <Route path="/view/journal" element={<Journal />} />
            <Route path="/create-bill" element={<CreateBill />} />
            <Route path="/entry-dashboard" element={<EntryDashboard />} />
            <Route path="/accounts" element={<Accounts />} />
            <Route path="/create-customer" element={<CreateCustomerPage />} />
            <Route path="/view/summary" element={<Summary />} />
            <Route path="/custom-view" element={<CustomView />} />
        </Routes>
    </Router>
);

export default AppRoutes;