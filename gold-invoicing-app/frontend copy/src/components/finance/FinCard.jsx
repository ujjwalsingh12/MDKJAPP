import React from "react";

export default function FinCard({ title, right, children }) {
    return (
        <section className="fin__card">
            {(title || right) && (
                <div className="fin__card-head">
                    {title ? <h3 className="fin__card-title">{title}</h3> : <div />}
                    {right ? <div>{right}</div> : null}
                </div>
            )}
            {children}
        </section>
    );
}