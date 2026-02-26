import React, { useEffect, useMemo, useRef, useState } from "react";
import { normalize } from "../utils";
import "./SmartSearchBar.css";

function SmartSearchBar({
    tableLayout,
    customers,
    data,
    value,
    onChangeValue,
    onApplyAndFetch, // (patch) => void  ✅ ViewTables will merge+fetch immediately
}) {
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const [hint, setHint] = useState("");
    const wrapRef = useRef(null);
    const inputRef = useRef(null);

    const layoutByKey = useMemo(() => {
        const m = new Map();
        (tableLayout || []).forEach((c) => m.set(c.key, c));
        return m;
    }, [tableLayout]);

    const fieldKeys = useMemo(() => (tableLayout || []).map((c) => c.key), [tableLayout]);

    const fieldValuePool = useMemo(() => {
        const pool = new Map();
        const rows = Array.isArray(data) ? data : [];

        for (const col of tableLayout || []) {
            const key = col.key;
            const s = new Set();
            for (const r of rows) {
                const v = r?.[key];
                if (v === null || v === undefined) continue;
                const sv = String(v).trim();
                if (!sv) continue;
                s.add(sv);
                if (s.size >= 60) break;
            }
            pool.set(key, Array.from(s));
        }

        const gstins = new Set();
        (customers || []).forEach((c) => {
            if (c?.gstin) gstins.add(String(c.gstin).trim());
            if (c?.name) gstins.add(`${String(c.gstin).trim()}  (${String(c.name).trim()})`);
        });

        if (pool.has("gstin")) {
            const merged = Array.from(new Set([...(pool.get("gstin") || []), ...Array.from(gstins)]));
            pool.set("gstin", merged.slice(0, 80));
        }

        return pool;
    }, [tableLayout, data, customers]);

    const presets = useMemo(() => ["today", "yesterday", "last7", "last30", "thismonth", "lastmonth"], []);

    // ---- cursor-aware tokenization ----
    const getCursorInfo = () => {
        const s = value || "";
        const pos = inputRef.current?.selectionStart ?? s.length;

        let start = pos;
        while (start > 0 && s[start - 1] !== " ") start--;
        let end = pos;
        while (end < s.length && s[end] !== " ") end++;

        const token = s.slice(start, end);
        const before = s.slice(0, start);
        const after = s.slice(end);

        return { s, pos, start, end, token, before, after };
    };

    const replaceToken = (newToken) => {
        const { before, after } = getCursorInfo();
        const next = `${before}${newToken}${after}`.replace(/\s+/g, " ").trimStart();
        onChangeValue(next);
        setOpen(true);
        requestAnimationFrame(() => inputRef.current?.focus());
    };

    // ---- suggestions engine ----
    const suggestions = useMemo(() => {
        const s = value || "";
        const pos = inputRef.current?.selectionStart ?? s.length;

        let start = pos;
        while (start > 0 && s[start - 1] !== " ") start--;
        let end = pos;
        while (end < s.length && s[end] !== " ") end++;

        const token = s.slice(start, end);
        const t = normalize(token);
        const low = t.toLowerCase();

        const idx = t.indexOf(":");
        if (idx >= 0) {
            const field = normalize(t.slice(0, idx));
            const afterColon = normalize(t.slice(idx + 1));
            const col = layoutByKey.get(field);

            if (!col) {
                return fieldKeys
                    .filter((k) => k.toLowerCase().startsWith(field.toLowerCase()))
                    .slice(0, 10)
                    .map((k) => ({ kind: "field-fix", label: `${k}:`, insert: `${k}:` }));
            }

            // DATE
            if (col.type === "date") {
                const out = [];
                for (const p of presets) {
                    if (!afterColon || p.startsWith(afterColon.toLowerCase())) out.push({ kind: "preset", label: `${field}:${p}`, insert: `${field}:${p}` });
                }
                for (const op of [">=", "<=", "=", ">", "<"]) {
                    if (!afterColon || op.startsWith(afterColon)) out.push({ kind: "op", label: `${field}:${op}`, insert: `${field}:${op}` });
                }
                return out.slice(0, 12);
            }

            // NUMBER
            if (col.type === "number") {
                const out = [];
                for (const op of [">=", "<=", "!=", "=", ">", "<"]) {
                    if (!afterColon || op.startsWith(afterColon)) out.push({ kind: "op", label: `${field}:${op}`, insert: `${field}:${op}` });
                }
                out.push({ kind: "hint", label: `${field}:10..20  (range)`, insert: `${field}:10..20` });

                const pool = fieldValuePool.get(field) || [];
                const matches = pool
                    .filter((v) => !afterColon || v.toLowerCase().includes(afterColon.toLowerCase()))
                    .slice(0, 8)
                    .map((v) => ({ kind: "value", label: `${field}:${v}`, insert: `${field}:${v}` }));

                return [...out, ...matches].slice(0, 12);
            }

            // TEXT
            const smartHints = [
                { kind: "hint", label: `${field}:~text  (contains)`, insert: `${field}:~` },
                { kind: "hint", label: `${field}:^text  (starts)`, insert: `${field}:^` },
                { kind: "hint", label: `${field}:!text  (not contains)`, insert: `${field}:!` },
                { kind: "hint", label: `${field}:null`, insert: `${field}:null` },
                { kind: "hint", label: `${field}:!null`, insert: `${field}:!null` },
            ];

            const pool = fieldValuePool.get(field) || [];
            const matches = pool
                .filter((v) => !afterColon || v.toLowerCase().includes(afterColon.toLowerCase()))
                .slice(0, 10)
                .map((v) => ({ kind: "value", label: `${field}:${v}`, insert: `${field}:${v}` }));

            return [...smartHints, ...matches].slice(0, 12);
        }

        // general suggestions
        const general = [];

        const fieldMatches = fieldKeys
            .filter((k) => !low || k.toLowerCase().includes(low))
            .slice(0, 10)
            .map((k) => ({ kind: "field", label: `${k}:`, insert: `${k}:` }));

        general.push(...fieldMatches);

        const boolKeys = ["bank", "is_debit"].filter((k) => layoutByKey.has(k));
        for (const k of boolKeys) {
            general.push({ kind: "bool", label: `${k}:true`, insert: `${k}:true` });
            general.push({ kind: "bool", label: `${k}:false`, insert: `${k}:false` });
        }

        if (layoutByKey.has("dated")) {
            for (const p of presets) general.push({ kind: "preset", label: `dated:${p}`, insert: `dated:${p}` });
        }

        return general.slice(0, 12);
    }, [value, layoutByKey, fieldKeys, presets, fieldValuePool]);

    useEffect(() => {
        if (!open) return;
        if (active >= suggestions.length) setActive(0);
    }, [open, active, suggestions.length]);

    useEffect(() => {
        const onDoc = (e) => {
            if (!wrapRef.current) return;
            if (!wrapRef.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener("mousedown", onDoc);
        return () => document.removeEventListener("mousedown", onDoc);
    }, []);

    // ---- parsing into patch ----
    const parseSmart = (q) => {
        const tokens = (q || "").split(/\s+/).map((x) => x.trim()).filter(Boolean);
        const patch = {};
        const freeText = [];

        for (const tok of tokens) {
            const i = tok.indexOf(":");
            if (i < 0) {
                freeText.push(tok);
                continue;
            }
            const field = normalize(tok.slice(0, i));
            const rhs = normalize(tok.slice(i + 1));
            const col = layoutByKey.get(field);
            if (!col || !rhs) continue;

            if (col.type === "number" || col.type === "date") patch[field] = { min: rhs, max: "" };
            else patch[field] = { value: rhs };
        }

        // free text -> inject as contains into top 2 text columns
        if (freeText.length) {
            const textCols = (tableLayout || []).filter((c) => c.type === "text");
            const preferred = ["bill_no", "gstin", "name", "purity", "entry_type", "remark_text"];
            const ordered = [
                ...preferred.map((k) => textCols.find((c) => c.key === k)).filter(Boolean),
                ...textCols.filter((c) => !preferred.includes(c.key)),
            ].slice(0, 2);

            const joined = freeText.join(" ");
            for (const c of ordered) {
                if (!patch[c.key]) patch[c.key] = { value: `~${joined}` };
            }
        }

        return patch;
    };

    const applyNow = () => {
        const patch = parseSmart(value);
        onApplyAndFetch?.(patch);
        setHint(Object.keys(patch).length ? `Applied ${Object.keys(patch).length} smart filters` : "No filters parsed");
    };

    const onKeyDown = (e) => {
        if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
            setActive((x) => Math.min(suggestions.length - 1, x + 1));
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
            setActive((x) => Math.max(0, x - 1));
        } else if (e.key === "Enter") {
            if (open && suggestions[active]) {
                e.preventDefault();
                replaceToken(suggestions[active].insert);
                return;
            }
            e.preventDefault();
            applyNow();
            setOpen(false);
        } else if (e.key === "Escape") {
            setOpen(false);
        }
    };

    return (
        <div ref={wrapRef} className="vt-smart">
            <div className="vt-smart__row">
                <div className="vt-smart__label">Smart Search</div>

                <div className="vt-smart__inputWrap">
                    <input
                        ref={inputRef}
                        className="vt-smart__input"
                        value={value}
                        onChange={(e) => {
                            onChangeValue(e.target.value);
                            setOpen(true);
                        }}
                        onFocus={() => setOpen(true)}
                        onKeyDown={onKeyDown}
                        placeholder='Try: bill_no:BILL-10 gstin:09CK purity:~22k dated:last30 rate:>7000 bank:true'
                        autoComplete="off"
                    />

                    <button
                        type="button"
                        className="vt-smart__btn"
                        onClick={() => {
                            applyNow();
                            setOpen(false);
                        }}
                        title="Apply smart query"
                    >
                        Apply
                    </button>
                </div>
            </div>

            {hint ? <div className="vt-smart__hint">{hint}</div> : null}

            {open && suggestions.length > 0 && (
                <div className="vt-smart__dd" role="listbox">
                    {suggestions.map((s, idx) => (
                        <div
                            key={`${s.kind}-${s.label}-${idx}`}
                            className={`vt-smart__ddItem ${idx === active ? "is-active" : ""}`}
                            onMouseEnter={() => setActive(idx)}
                            onMouseDown={(e) => {
                                e.preventDefault();
                                replaceToken(s.insert);
                            }}
                            role="option"
                        >
                            <div className="vt-smart__ddLeft">{s.label}</div>
                            <div className="vt-smart__ddRight">{s.kind}</div>
                        </div>
                    ))}
                </div>
            )}

            <div className="vt-smart__help">
                <span className="vt-smart__chip">field:value</span>
                <span className="vt-smart__chip">rate:&gt;7000</span>
                <span className="vt-smart__chip">dated:last30</span>
                <span className="vt-smart__chip">purity:~22k</span>
                <span className="vt-smart__chip">bank:true</span>
            </div>
        </div>
    );
}

export default SmartSearchBar;