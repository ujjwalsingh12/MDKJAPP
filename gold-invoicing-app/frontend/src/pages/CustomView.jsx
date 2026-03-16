import React, { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { useCompany } from "../CompanyContext";
import "./CustomView.css";

const API_BASE = "http://localhost:5003/api/queries";

// Current tables in the new schema
const TABLES = [
    "journal", "bill", "stock", "cash",
    "customer_details", "remarks", "stock_summary",
];

// ─────────────────────────────────────────────────────────────────────────────
// Preset queries grouped by category.
// Replace values in SINGLE QUOTES where you see <placeholder> comments.
// ─────────────────────────────────────────────────────────────────────────────
const PRESET_CATEGORIES = [
    {
        label: "Browse",
        presets: [
            {
                label: "Recent journal",
                sql:
`SELECT *
FROM journal
ORDER BY id DESC
LIMIT 50;`,
            },
            {
                label: "Today's entries",
                sql:
`SELECT *
FROM journal
WHERE dated = CURRENT_DATE
ORDER BY id DESC;`,
            },
            {
                label: "All customers",
                sql:
`SELECT *
FROM customer_details
ORDER BY name;`,
            },
            {
                label: "Stock WAC summary",
                sql:
`SELECT *
FROM stock_summary
ORDER BY purity;`,
            },
            {
                label: "Recent bills",
                sql:
`SELECT
  bill_no,
  MAX(dated)                                                    AS dated,
  MAX(customer_name)                                            AS customer,
  MAX(cust_id)                                                  AS cust_id,
  COUNT(*)                                                      AS items,
  SUM(amount)                                                   AS taxable,
  MAX(cgst_rate)                                                AS cgst_pct,
  MAX(sgst_rate)                                                AS sgst_pct,
  ROUND(
    SUM(amount) * (1 + MAX(cgst_rate)/100 + MAX(sgst_rate)/100 + MAX(igst_rate)/100)
    + MAX(hallmarking),
  0)                                                            AS grand_total
FROM bill
GROUP BY bill_no
ORDER BY MAX(dated) DESC, MAX(id) DESC
LIMIT 30;`,
            },
            {
                label: "Recent cash",
                sql:
`SELECT
  c.*,
  cd.name AS customer_name
FROM cash c
LEFT JOIN customer_details cd ON cd.cust_id = c.cust_id
ORDER BY c.id DESC
LIMIT 50;`,
            },
            {
                label: "Recent stock",
                sql:
`SELECT
  s.*,
  cd.name AS customer_name
FROM stock s
LEFT JOIN customer_details cd ON cd.cust_id = s.cust_id
ORDER BY s.id DESC
LIMIT 50;`,
            },
            {
                label: "Recent remarks",
                sql:
`SELECT
  r.*,
  cd.name AS customer_name
FROM remarks r
LEFT JOIN customer_details cd ON cd.cust_id = r.cust_id
ORDER BY r.remark_id DESC
LIMIT 50;`,
            },
        ],
    },
    {
        label: "Bills",
        presets: [
            {
                label: "Bills this month",
                sql:
`SELECT
  bill_no,
  MAX(dated)     AS dated,
  MAX(customer_name) AS customer,
  COUNT(*)       AS items,
  SUM(amount)    AS taxable,
  MAX(cgst_rate) AS cgst_pct,
  ROUND(
    SUM(amount) * (1 + MAX(cgst_rate)/100 + MAX(sgst_rate)/100 + MAX(igst_rate)/100)
    + MAX(hallmarking),
  0)             AS grand_total
FROM bill
WHERE dated >= DATE_TRUNC('month', CURRENT_DATE)
GROUP BY bill_no
ORDER BY MAX(dated) DESC;`,
            },
            {
                label: "Monthly revenue",
                sql:
`SELECT
  TO_CHAR(DATE_TRUNC('month', dated), 'YYYY-MM') AS month,
  COUNT(DISTINCT bill_no)                         AS bills,
  SUM(amount)                                     AS total_journal_amount
FROM journal
WHERE entry_type = 'bill'
  AND dated >= DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '11 months'
GROUP BY month
ORDER BY month DESC;`,
            },
            {
                label: "Top customers by revenue",
                sql:
`SELECT
  cd.name,
  cd.cust_id,
  cd.phone,
  COUNT(DISTINCT j.bill_no) AS total_bills,
  SUM(j.amount)             AS total_revenue
FROM journal j
JOIN customer_details cd ON cd.cust_id = j.cust_id
WHERE j.entry_type = 'bill'
GROUP BY cd.cust_id, cd.name, cd.phone
ORDER BY total_revenue DESC
LIMIT 20;`,
            },
            {
                label: "Items in a bill",
                sql:
`-- Replace the bill_no value below
SELECT *
FROM bill
WHERE bill_no = 'RJ/25-26/001'
ORDER BY id;`,
            },
            {
                label: "Bills by customer",
                sql:
`-- Replace the cust_id value below
SELECT
  bill_no,
  MAX(dated)  AS dated,
  COUNT(*)    AS items,
  SUM(amount) AS taxable,
  ROUND(
    SUM(amount) * (1 + MAX(cgst_rate)/100 + MAX(sgst_rate)/100 + MAX(igst_rate)/100)
    + MAX(hallmarking),
  0)          AS grand_total
FROM bill
WHERE cust_id = 'CUST-0001'
GROUP BY bill_no
ORDER BY MAX(dated) DESC;`,
            },
        ],
    },
    {
        label: "Customers",
        presets: [
            {
                label: "Find customer",
                sql:
`-- Replace search_term with part of a name, phone, or GSTIN
SELECT *
FROM customer_details
WHERE name    ILIKE '%search_term%'
   OR phone   ILIKE '%search_term%'
   OR gstin   ILIKE '%search_term%'
ORDER BY name;`,
            },
            {
                label: "Customer ledger",
                sql:
`-- Replace the cust_id value below
SELECT
  j.id          AS journal_ts,
  j.entry_type,
  j.bill_no,
  j.amount,
  j.dated,
  CASE WHEN j.is_debit THEN 'Debit' ELSE 'Credit' END AS direction,
  CASE WHEN j.bank    THEN 'Bank'  ELSE 'Cash'   END AS payment_mode
FROM journal j
WHERE j.cust_id = 'CUST-0001'
ORDER BY j.dated DESC, j.id DESC;`,
            },
            {
                label: "Update customer phone",
                sql:
`-- Replace cust_id and phone values below
UPDATE customer_details
SET phone = '9999999999'
WHERE cust_id = 'CUST-0001';`,
            },
            {
                label: "Update customer address",
                sql:
`-- Replace cust_id, address, and email values below
UPDATE customer_details
SET address = 'New full address here',
    email   = 'email@example.com'
WHERE cust_id = 'CUST-0001';`,
            },
            {
                label: "Customer entry counts",
                sql:
`-- Check how many entries are linked before deleting a customer
-- Replace the cust_id value below
SELECT
  (SELECT COUNT(*) FROM bill    WHERE cust_id = 'CUST-0001') AS bills,
  (SELECT COUNT(*) FROM stock   WHERE cust_id = 'CUST-0001') AS stock_rows,
  (SELECT COUNT(*) FROM cash    WHERE cust_id = 'CUST-0001') AS cash_rows,
  (SELECT COUNT(*) FROM remarks WHERE cust_id = 'CUST-0001') AS remarks_rows,
  (SELECT COUNT(*) FROM journal WHERE cust_id = 'CUST-0001') AS journal_rows;`,
            },
            {
                label: "Delete customer",
                sql:
`-- DANGER: Only run after confirming all counts above are 0.
-- Replace the cust_id value below.
DELETE FROM customer_details
WHERE cust_id = 'CUST-0001';`,
            },
        ],
    },
    {
        label: "Edit / Fix",
        presets: [
            {
                label: "Update bill item",
                sql:
`-- Fix rate and recalculate amount for one bill row
-- Replace id, rate values below
UPDATE bill
SET rate   = 5500,
    amount = weight * 5500
WHERE id = 1;`,
            },
            {
                label: "Update stock entry",
                sql:
`-- Fix rate/amount on a stock entry; trigger recalculates WAC
-- Replace id, rate values below
UPDATE stock
SET rate        = 5500,
    amount      = weight * 5500,
    description = 'Rate corrected'
WHERE id = 1;`,
            },
            {
                label: "Update cash amount",
                sql:
`-- Replace id and amount values below
UPDATE cash
SET amount = 10000
WHERE id = 1;`,
            },
            {
                label: "Update remark",
                sql:
`-- Replace remark_id and new text below
UPDATE remarks
SET remark = 'Updated remark text here'
WHERE remark_id = 1;`,
            },
            {
                label: "Delete entry (safe)",
                sql:
`-- Uses the stored proc — removes source row + journal row atomically
-- entry_type: 'bill' | 'stock' | 'cash' | 'remarks'
-- Replace entry_type, entry_id, and reason below
SELECT * FROM delete_journal(
    'stock',   -- entry_type
    1,         -- entry_id (id from source table)
    'Reason for deletion'
);`,
            },
            {
                label: "Recalculate WAC",
                sql:
`-- Replays all stock rows in date/id order and recomputes WAC from scratch.
-- Run after any manual UPDATE or DELETE on the stock table.
SELECT * FROM recalculate_stock_summary();`,
            },
            {
                label: "Fix journal amount",
                sql:
`-- Directly patch the amount recorded on a journal row
-- Replace the id (timestamp) and amount below
UPDATE journal
SET amount = 50000
WHERE id = '2026-03-16 10:00:00';`,
            },
        ],
    },
    {
        label: "Debug",
        presets: [
            {
                label: "Debit vs credit by type",
                sql:
`SELECT
  entry_type,
  CASE WHEN is_debit THEN 'Debit' ELSE 'Credit' END AS direction,
  COUNT(*)    AS count,
  SUM(amount) AS total_amount
FROM journal
GROUP BY entry_type, is_debit
ORDER BY entry_type, is_debit DESC;`,
            },
            {
                label: "Cash flow: bank vs cash",
                sql:
`SELECT
  CASE WHEN bank     THEN 'Bank'   ELSE 'Cash'   END AS payment_mode,
  CASE WHEN is_debit THEN 'Debit'  ELSE 'Credit' END AS direction,
  COUNT(*)    AS entries,
  SUM(amount) AS total_amount
FROM cash
GROUP BY bank, is_debit
ORDER BY payment_mode, direction;`,
            },
            {
                label: "Verify WAC totals",
                sql:
`-- Compare stock_summary against raw stock table totals.
-- weight_diff should be 0 for each purity.
SELECT
  ss.purity,
  ss.total_weight                                                    AS summary_weight,
  ss.avg_rate,
  COALESCE(SUM(CASE WHEN s.is_debit THEN s.weight ELSE -s.weight END), 0) AS raw_net_weight,
  ROUND(ss.total_weight
    - COALESCE(SUM(CASE WHEN s.is_debit THEN s.weight ELSE -s.weight END), 0), 4) AS weight_drift
FROM stock_summary ss
LEFT JOIN stock s ON s.purity = ss.purity
GROUP BY ss.purity, ss.total_weight, ss.avg_rate
ORDER BY ss.purity;`,
            },
            {
                label: "Bill journal orphans",
                sql:
`-- Journal rows with entry_type='bill' where bill_no doesn't exist in bill table
SELECT j.*
FROM journal j
LEFT JOIN bill b ON b.bill_no = j.bill_no
WHERE j.entry_type = 'bill'
  AND b.bill_no IS NULL;`,
            },
            {
                label: "Stock with zero rate",
                sql:
`-- Stock entries that have no rate set (WAC impact: pulls avg down)
SELECT s.*, cd.name AS customer_name
FROM stock s
LEFT JOIN customer_details cd ON cd.cust_id = s.cust_id
WHERE s.rate = 0 OR s.rate IS NULL
ORDER BY s.dated DESC;`,
            },
            {
                label: "Bills with zero-amount items",
                sql:
`SELECT *
FROM bill
WHERE amount = 0
ORDER BY dated DESC;`,
            },
            {
                label: "Monthly journal totals",
                sql:
`SELECT
  TO_CHAR(DATE_TRUNC('month', dated), 'YYYY-MM')          AS month,
  COUNT(*)                                                 AS entries,
  SUM(CASE WHEN is_debit  THEN amount ELSE 0 END)          AS total_debit,
  SUM(CASE WHEN NOT is_debit THEN amount ELSE 0 END)       AS total_credit,
  SUM(CASE WHEN is_debit  THEN amount ELSE -amount END)    AS net
FROM journal
GROUP BY month
ORDER BY month DESC
LIMIT 24;`,
            },
            {
                label: "Customers with no entries",
                sql:
`-- Customers who were created but have no journal activity
SELECT cd.*
FROM customer_details cd
LEFT JOIN journal j ON j.cust_id = cd.cust_id
WHERE j.cust_id IS NULL
ORDER BY cd.name;`,
            },
        ],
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
    const { companyKey } = useCompany();

    const [password, setPassword] = useState(() => sessionStorage.getItem(SESSION_KEY) || "");
    const [sql, setSql] = useState("SELECT *\nFROM journal\nORDER BY id DESC\nLIMIT 50;");
    const [results, setResults] = useState(null); // { columns, rows, time }
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [activeCategory, setActiveCategory] = useState(0);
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
            const res = await axios.post(
                `${API_BASE}/free`,
                { password, query: q, page: 1, page_size: 500 },
                { headers: { "X-Company": companyKey } },
            );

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
    }, [sql, password, companyKey]);

    const handleKeyDown = (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
            e.preventDefault();
            runQuery();
            return;
        }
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
        setSql(`SELECT * FROM ${table} ORDER BY id DESC LIMIT 50;`);
        textareaRef.current?.focus();
    };

    const loadPreset = (preset) => {
        setSql(preset.sql);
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

    const activeCat = PRESET_CATEGORIES[activeCategory];

    return (
        <div className="cv__page">
            <div className="cv__header">
                <h1 className="cv__title">Custom View</h1>
                <p className="cv__subtitle">
                    SQL console — active DB:&nbsp;
                    <strong style={{ textTransform: "uppercase" }}>{companyKey}</strong>
                </p>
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

                {/* Preset category tabs */}
                <div className="cv__section-label">Presets</div>
                <div className="cv__preset-tabs">
                    {PRESET_CATEGORIES.map((cat, idx) => (
                        <button
                            key={cat.label}
                            className={`cv__preset-tab${idx === activeCategory ? " cv__preset-tab--active" : ""}`}
                            onClick={() => setActiveCategory(idx)}
                        >
                            {cat.label}
                        </button>
                    ))}
                </div>
                <div className="cv__chips cv__chips--presets">
                    {activeCat.presets.map((p) => (
                        <button
                            key={p.label}
                            className="cv__chip cv__chip--preset"
                            onClick={() => loadPreset(p)}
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
                        rows={10}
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
