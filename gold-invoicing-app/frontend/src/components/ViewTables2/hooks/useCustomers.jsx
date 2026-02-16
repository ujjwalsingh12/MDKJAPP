import { useEffect, useState } from "react";
import { fetchAll } from "../../../api/index";

export const useCustomers = () => {
    const [customers, setCustomers] = useState([]);

    useEffect(() => {
        let alive = true;

        const loadCustomers = async () => {
            try {
                const res = await fetchAll("customer_details", {
                    page: 1,
                    page_size: 100,
                });
                if (!alive) return;
                setCustomers(res.data || []);
            } catch (err) {
                console.error("Failed to load customers:", err);
            }
        };

        loadCustomers();
        return () => {
            alive = false;
        };
    }, []);

    return { customers };
};