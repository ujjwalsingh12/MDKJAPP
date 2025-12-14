import React, { useEffect, useMemo, useState } from "react";
import { fetchAll, fetchByGSTIN } from "../api";
import ViewTables from "../components/ViewTables";
import CreateCustomer from "../components/CreateCustomer";
import "../pages/EntryDashboard.css";

export default function CreateCustomerPage() {
    return (
        <div className="accounts__page">
            <section className="accounts__card">
                <div className="accounts__card-head">
                    <h3 className="accounts__card-title">Add New Customer</h3>
                </div>
                <CreateCustomer />
            </section>
        </div>)
}