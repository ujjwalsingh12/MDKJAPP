export const toNum = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
};

export const formatINR = (v, fractionDigits = 2) => {
    const n = toNum(v);
    return `₹${n.toLocaleString("en-IN", {
        minimumFractionDigits: fractionDigits,
        maximumFractionDigits: fractionDigits,
    })}`;
};

export const isoDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : "");

export const maxDate = (a, b) => (!a ? b : !b ? a : (a > b ? a : b));

export const fmt = (v, digits = 3) =>
    toNum(v).toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const fmtRate = (v) =>
    toNum(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });