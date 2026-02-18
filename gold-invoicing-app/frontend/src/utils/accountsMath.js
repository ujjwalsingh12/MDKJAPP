import { toNum, isoDate, maxDate } from "./calculations";

export function computeJournalMetrics(entries) {
    let totalCredits = 0,
        totalDebits = 0,
        billTotal = 0,
        cashTotal = 0,
        bankTotal = 0,
        nonBankTotal = 0,
        remarksCount = 0,
        lastDated = "";

    for (const e of entries) {
        const amt = toNum(e.amount);
        const dated = isoDate(e.dated);

        if (dated) lastDated = maxDate(lastDated, dated);

        if (e.entry_type === "remarks") {
            remarksCount += 1;
            continue;
        }

        if (e.is_debit) totalDebits += amt;
        else totalCredits += amt;

        if (e.entry_type === "bill") billTotal += amt;
        if (e.entry_type === "cash") cashTotal += amt;

        if (e.bank) bankTotal += amt;
        else nonBankTotal += amt;
    }

    return {
        totalCredits,
        totalDebits,
        net: totalCredits - totalDebits,
        billTotal,
        cashTotal,
        bankTotal,
        nonBankTotal,
        remarksCount,
        lastDated,
    };
}

export function computeCustomerSummaries(customers, journalEntries) {
    const map = new Map();

    for (const c of customers) {
        map.set(c.gstin, {
            gstin: c.gstin,
            name: c.name,
            phone: c.phone,
            address: c.address,
            totalCredits: 0,
            totalDebits: 0,
            billTotal: 0,
            cashTotal: 0,
            entriesCount: 0,
            lastDated: "",
        });
    }

    for (const e of journalEntries) {
        const gstin = e.gstin;
        if (!map.has(gstin)) {
            map.set(gstin, {
                gstin,
                name: "(Unknown Party)",
                phone: "",
                address: "",
                totalCredits: 0,
                totalDebits: 0,
                billTotal: 0,
                cashTotal: 0,
                entriesCount: 0,
                lastDated: "",
            });
        }

        const row = map.get(gstin);
        row.entriesCount += 1;

        const dated = isoDate(e.dated);
        if (dated) row.lastDated = maxDate(row.lastDated, dated);

        if (e.entry_type === "remarks") continue;

        const amt = toNum(e.amount);
        if (e.is_debit) row.totalDebits += amt;
        else row.totalCredits += amt;

        if (e.entry_type === "bill") row.billTotal += amt;
        if (e.entry_type === "cash") row.cashTotal += amt;
    }

    return Array.from(map.values()).map((r) => ({ ...r, net: r.totalCredits - r.totalDebits }));
}

export function findSuspiciousJournal(entries) {
    const BIG = 1_00_00_000; // 1 crore
    return entries.filter((e) => {
        const amt = toNum(e.amount);
        const isBig = amt >= BIG;
        const dated = isoDate(e.dated);
        const isWeirdDated = !dated;
        const remarksWithAmount = e.entry_type === "remarks" && toNum(e.amount) > 0;
        return isBig || isWeirdDated || remarksWithAmount;
    });
}
