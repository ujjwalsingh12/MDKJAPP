import React, { useState } from 'react';
import { createCustomer } from '../api/index'; // Uncomment and implement this API call
import './CreateCustomer.css';
import '../pages/EntryDashboard.css';

const initialState = {
    gstin: '',
    name: '',
    address: '',
    phone: '',
    email: '',
};

const NewCustomerForm = ({ onSuccess }) => {
    const [form, setForm] = useState(initialState);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleChange = (field, value) => {
        setForm(prev => ({ ...prev, [field]: value }));
    };

    const validate = () => {
        if (!form.gstin || form.gstin.length < 3) return "GSTIN is required";
        if (!form.name) return "Name is required";
        // Optionally add more validation here
        return '';
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        const err = validate();
        if (err) {
            setError(err);
            return;
        }
        setLoading(true);
        try {
            await createCustomer(form); // Implement this API call
            setLoading(false);
            alert('Customer created successfully!');
            setForm(initialState);
            if (onSuccess) onSuccess();
        } catch (err) {
            setLoading(false);
            setError(err?.response?.data?.error || 'Failed to create customer');
        }
    };

    return (
        <div className="css-reset">
            <form className="" onSubmit={handleSubmit}>
                <div className="form-table">

                    <div className="form-table__row">
                        <span className="form-table__label">GSTIN *</span>
                        <span className="form-table__value">
                            <input
                                className="entry-dashboard__input form-table__input"
                                value={form.gstin}
                                onChange={(e) => handleChange("gstin", e.target.value.toUpperCase())}
                                maxLength={15}
                                required
                                placeholder="Enter GSTIN"
                            />
                        </span>
                    </div>

                    <div className="form-table__row">
                        <span className="form-table__label">Name *</span>
                        <span className="form-table__value">
                            <input
                                className="entry-dashboard__input form-table__input"
                                value={form.name}
                                onChange={(e) => handleChange("name", e.target.value)}
                                required
                                placeholder="Customer Name"
                            />
                        </span>
                    </div>

                    <div className="form-table__row form-table__row--textarea">
                        <span className="form-table__label">Address</span>
                        <span className="form-table__value">
                            <textarea
                                className="entry-dashboard__textarea form-table__textarea"
                                value={form.address}
                                onChange={(e) => handleChange("address", e.target.value)}
                                placeholder="Address"
                            />
                        </span>
                    </div>

                    <div className="form-table__row">
                        <span className="form-table__label">Phone</span>
                        <span className="form-table__value">
                            <input
                                className="entry-dashboard__input form-table__input"
                                value={form.phone}
                                onChange={(e) => handleChange("phone", e.target.value)}
                                maxLength={15}
                                placeholder="Phone Number"
                            />
                        </span>
                    </div>

                    <div className="form-table__row">
                        <span className="form-table__label">Email</span>
                        <span className="form-table__value">
                            <input
                                className="entry-dashboard__input form-table__input"
                                type="email"
                                value={form.email}
                                onChange={(e) => handleChange("email", e.target.value)}
                                placeholder="Email"
                            />
                        </span>
                    </div>

                    {error && (
                        <div className="form-table__error">
                            {error}
                        </div>
                    )}
                </div>

                <button
                    type="submit"
                    className="entry-dashboard__submit-button"
                    disabled={loading}
                >
                    {loading ? "Saving..." : "Create Customer"}
                </button>
            </form>
        </div>
    );
};

export default NewCustomerForm;