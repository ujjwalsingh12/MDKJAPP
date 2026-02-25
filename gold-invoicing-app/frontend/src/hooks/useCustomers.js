import { useState, useEffect, useMemo } from 'react';
import { fetchAll } from '../api';

export const useCustomers = () => {
  const [customers, setCustomers] = useState([]);
  const [customerSearchTerm, setCustomerSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const loadCustomers = async () => {
      setLoading(true);
      console.debug('[useCustomers] Fetching customer_details...');
      try {
        const response = await fetchAll('customer_details', {
          page: 1,
          page_size: 100
        });
        const data = response.data || [];
        console.debug('[useCustomers] Loaded customers:', data.length, data);
        setCustomers(data);
      } catch (err) {
        console.error('[useCustomers] Error loading customers:', err);
        setError(err);
      } finally {
        setLoading(false);
      }
    };

    loadCustomers();
  }, []);

  const filteredCustomers = useMemo(() => {
    const search = customerSearchTerm.trim().toLowerCase();
    if (!search) return customers;

    return customers.filter((customer) => {
      const name = (customer.name || '').toLowerCase();
      const phone = (customer.phone || '').toString();
      const gstin = (customer.gstin || '').toLowerCase();

      return (
        name.includes(search) ||
        phone.includes(search) ||
        gstin.includes(search)
      );
    });
  }, [customerSearchTerm, customers]);

  return {
    customers,
    filteredCustomers,
    customerSearchTerm,
    setCustomerSearchTerm,
    loading,
    error
  };
};
