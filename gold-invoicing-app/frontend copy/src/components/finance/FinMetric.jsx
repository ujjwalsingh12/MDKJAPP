import React from "react";

export default function FinMetric({ label, value, tone }) {
    const cls = ["fin__metric", tone ? `fin__metric--${tone}` : ""].join(" ").trim();
    return (
        <div className={cls}>
            <div className="fin__metric-label">{label}</div>
            <div className="fin__metric-value">{value}</div>
        </div>
    );
}