import React, { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import "./CustomView.css";

const API_BASE = "http://localhost:5003/api/queries";

const TABLES = [
    "journal", "bill", "bill_details", "cash", "stock",
    "gold", "customer_details", "remarks",
];

const PRESETS = [
    {
        label: "Recent journal",
        sql: "SELECT *\nFROM journal\nORDER BY id DESC\nLIMIT 50;",
    },
    {
        label: "Today's entries",
        sql: "SELECT *\nFROM journal\nWHERE dated = CURRENT_DATE\nORDER BY id DESC;",
    },
    {
        label: "Recent bills",
        sql: "SELECT *\nFROM bill_details\nORDER BY id DESC\nLIMIT 50;",
    },
    {
        label: "Bills this month",
        sql: "SELECT *\nFROM bill_details\nWHERE dated >= DATE_TRUNC('month', CURRENT_DATE)\nORDER BY dated DESC;",
    },
    {
        label: "All customers",
        sql: "SELECT *\nFROM customer_details\nORDER BY name;",
    },
    {
        label: "Monthly totals",
        sql: "SELECT\n  TO_CHAR(dated, 'YYYY-MM') AS month,\n  COUNT(*) AS entries,\n  SUM(amount) AS total\nFROM journal\nGROUP BY month\nORDER BY month DESC;",
    },
    {
        label: "Bill summary",
        sql: "SELECT\n  bill_no,\n  dated,\n  COUNT(*) AS items,\n  SUM(amount) AS taxable,\n  MAX(grand_total) AS grand_total\nFROM bill_details\nGROUP BY bill_no, dated\nORDER BY dated DESC\nLIMIT 30;",
    },
    {
        label: "Current stock",
        sql: "SELECT *\nFROM stock\nORDER BY id DESC\nLIMIT 50;",
    },
];

const SESSION_KEY = "cv_password";

function toCSV(columns, rows) {
    const header = columns.join(",");
    const body = rows.map((r) =>
        columns.map((c) => {
            const v = r[c];
            if (v == null) return "";
            const s = String(v);
            return s.includes(",") || s.includes('"') || s.includes("\n")
                ? `"${s.replace(/"/g, '""')}"`
                : s;
        }).join(",")
    );
    return [header, ...body].join("\n");
}

export default function CustomView() {
    const [password, setPassword] = useState(() => sessionStorage.getItem(SESSION_KEY) || "");
    const [sql, setSql] = useState("SELECT *\nFROM journal\nORDER BY id DESC\nLIMIT 50;");
    const [results, setResults] = useState(null); // { columns, rows, time }
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const textareaRef = useRef(null);

    useEffect(() => {
        sessionStorage.setItem(SESSION_KEY, password);
    }, [password]);

    const runQuery = useCallback(async () => {
        const q = sql.trim();
        if (!q) return;
        if (!password) { setError("Password is required."); return; }

        setLoading(true);
        setError("");
        setResults(null);
        const t0 = performance.now();

        try {
            const res = await axios.post(`${API_BASE}/free`, {
                password,
                query: q,
                page: 1,
                page_size: 500,
            });

            const elapsed = ((performance.now() - t0) / 1000).toFixed(2);

            if (res.data?.status === "success") {
                const rows = res.data.data || [];
                const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
                setResults({ columns, rows, time: elapsed });
            } else {
                setError(res.data?.message || "Query failed.");
            }
        } catch (err) {
            setError(err.response?.data?.message || err.message || "Request failed.");
        } finally {
            setLoading(false);
        }
    }, [sql, password]);

    // Ctrl/Cmd + Enter to run
    const handleKeyDown = (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
            e.preventDefault();
            runQuery();
            return;
        }
        // Tab → insert 2 spaces
        if (e.key === "Tab") {
            e.preventDefault();
            const el = e.target;
            const start = el.selectionStart;
            const end = el.selectionEnd;
            const next = sql.slice(0, start) + "  " + sql.slice(end);
            setSql(next);
            requestAnimationFrame(() => {
                el.selectionStart = el.selectionEnd = start + 2;
            });
        }
    };

    const insertTable = (table) => {
        const snippet = `SELECT * FROM ${table} ORDER BY id DESC LIMIT 50;`;
        setSql(snippet);
        textareaRef.current?.focus();
    };

    const copyCSV = () => {
        if (!results) return;
        const csv = toCSV(results.columns, results.rows);
        navigator.clipboard.writeText(csv).catch(() => {
            const el = document.createElement("textarea");
            el.value = csv;
            document.body.appendChild(el);
            el.select();
            document.execCommand("copy");
            document.body.removeChild(el);
        });
    };

    const formatCell = (col, val) => {
        if (val === null || val === undefined) return <span className="cv__null">NULL</span>;
        if (typeof val === "boolean") return val ? "true" : "false";
        return String(val);
    };

    return (
        <div className="cv__page">
            <div className="cv__header">
                <h1 className="cv__title">Custom View</h1>
                <p className="cv__subtitle">Run SQL queries directly against the database</p>
            </div>

            {/* ── Editor card ── */}
            <section className="cv__card">
                {/* Password */}
                <div className="cv__password-row">
                    <label className="cv__label">Password</label>
                    <input
                        type="password"
                        className="cv__input cv__input--password"
                        placeholder="DB access password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                    />
                    <span className="cv__hint">Saved in session</span>
                </div>

                {/* Table chips */}
                <div className="cv__section-label">Tables</div>
                <div className="cv__chips">
                    {TABLES.map((t) => (
                        <button
                            key={t}
                            className="cv__chip"
                            onClick={() => insertTable(t)}
                            title={`SELECT * FROM ${t} LIMIT 50`}
                        >
                            {t}
                        </button>
                    ))}
                </div>

                {/* Presets */}
                <div className="cv__section-label">Presets</div>
                <div className="cv__chips cv__chips--presets">
                    {PRESETS.map((p) => (
                        <button
                            key={p.label}
                            className="cv__chip cv__chip--preset"
                            onClick={() => { setSql(p.sql); textareaRef.current?.focus(); }}
                        >
                            {p.label}
                        </button>
                    ))}
                </div>

                {/* SQL editor */}
                <div className="cv__editor-wrap">
                    <textarea
                        ref={textareaRef}
                        className="cv__editor"
                        value={sql}
                        onChange={(e) => setSql(e.target.value)}
                        onKeyDown={handleKeyDown}
                        spellCheck={false}
                        rows={8}
                        placeholder="SELECT * FROM journal ORDER BY id DESC LIMIT 50;"
                    />
                </div>

                <div className="cv__run-row">
                    <button
                        className="cv__run-btn"
                        onClick={runQuery}
                        disabled={loading}
                    >
                        {loading ? "Running…" : "▶  Run Query"}
                    </button>
                    <span className="cv__hint">Ctrl + Enter</span>
                    <button
                        className="cv__clear-btn"
                        onClick={() => { setSql(""); setResults(null); setError(""); textareaRef.current?.focus(); }}
                    >
                        Clear
                    </button>
                </div>

                {error && <div className="cv__error">{error}</div>}
            </section>

            {/* ── Results card ── */}
            {results && (
                <section className="cv__card">
                    <div className="cv__results-meta">
                        <span className="cv__results-count">
                            {results.rows.length} row{results.rows.length !== 1 ? "s" : ""}
                        </span>
                        <span className="cv__results-time">{results.time}s</span>
                        <button className="cv__copy-btn" onClick={copyCSV}>
                            Copy CSV
                        </button>
                    </div>

                    {results.rows.length === 0 ? (
                        <div className="cv__empty">Query returned no rows.</div>
                    ) : (
                        <div className="cv__table-wrap">
                            <table className="cv__table">
                                <thead>
                                    <tr>
                                        {results.columns.map((col) => (
                                            <th key={col} className="cv__th">{col}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {results.rows.map((row, i) => (
                                        <tr key={i} className="cv__tr">
                                            {results.columns.map((col) => (
                                                <td key={col} className="cv__td">
                                                    {formatCell(col, row[col])}
                                                </td>
                                            ))}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            )}
        </div>
    );
}
