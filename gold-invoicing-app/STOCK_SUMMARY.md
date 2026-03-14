# Stock Summary — Weighted Average Cost (WAC)

**Date:** 2026-03-14
**Status:** Design discussion — not yet implemented

---

## What Is This?

This feature tracks the **running weighted average rate** for each type of stock (by purity: 22ct, 18ct, 75ct, etc.).

It answers the question: *"For the gold I currently hold in stock, what did it cost me on average per gram?"*

This is the standard **Weighted Average Cost (WAC)** method used in inventory/commodity accounting.

---

## The Formula

### When buying stock (is_debit = true):
```
new_avg_rate = (existing_weight × existing_avg_rate + incoming_weight × incoming_rate)
               ─────────────────────────────────────────────────────────────────────
                              (existing_weight + incoming_weight)

new_total_weight = existing_weight + incoming_weight
```

### When selling stock (is_debit = false):
```
avg_rate stays the same  ← WAC assumption: cost doesn't change on sale
new_total_weight = existing_weight - sold_weight
```

---

## Example Walkthrough

| Event | Action | Weight | Rate | Avg Rate | Running Weight |
|---|---|---|---|---|---|
| Start | — | 0 | — | — | 0 |
| Buy 10g @ ₹20 | stock in | +10 | 20 | **(0×0 + 10×20) / 10 = 20** | 10 |
| Buy 10g @ ₹40 | stock in | +10 | 40 | **(10×20 + 10×40) / 20 = 30** | 20 |
| Sell 10g | stock out | -10 | — | **still 30** (WAC) | 10 |
| Buy 20g @ ₹60 | stock in | +20 | 60 | **(10×30 + 20×60) / 30 = 50** | 30 |

After all events: **30g available @ avg rate ₹50**

---

## Dimension: Purity

Stock in this app is gold in different purities. Each purity is tracked independently:

| Purity | Running Weight | Avg Rate |
|---|---|---|
| 22ct | 30.000g | ₹6,200 |
| 18ct | 15.500g | ₹5,100 |
| 75ct | 8.200g | ₹4,800 |

---

## Implementation Options

### Option A: `stock_summary` Table + Trigger (Recommended)

A separate summary table with one row per purity, updated by a PostgreSQL trigger on every `stock` INSERT.

```sql
CREATE TABLE stock_summary (
    purity        VARCHAR(10)   PRIMARY KEY,
    total_weight  NUMERIC(10,3) NOT NULL DEFAULT 0,
    avg_rate      NUMERIC(10,2) NOT NULL DEFAULT 0,
    last_updated  TIMESTAMP DEFAULT NOW()
);
```

**Trigger on `stock` INSERT:**
- If `is_debit = true` (buying): apply WAC formula to update `avg_rate` and add weight
- If `is_debit = false` (selling): subtract weight, `avg_rate` stays unchanged
- UPSERT on `purity` — creates row if first time seeing that purity

**Pros:**
- Always up-to-date, O(1) reads
- No need to replay all historical transactions
- Simple to query: `SELECT * FROM stock_summary`

**Cons:**
- Trigger fires on every stock insert (minor overhead)
- Retroactive corrections (UPDATE/DELETE on stock) don't auto-update summary — needs manual recalculate

---

### Option B: Function That Replays History

A function that reads all `stock` rows ordered by `dated, id` and computes WAC incrementally.

```sql
CREATE FUNCTION compute_stock_summary()
RETURNS TABLE(purity VARCHAR, total_weight NUMERIC, avg_rate NUMERIC)
```

**Pros:**
- Always correct — recomputes from source of truth
- Handles past edits/deletions naturally

**Cons:**
- Gets slow as stock table grows (full table scan + ordered replay)
- Not suitable for real-time display at scale

---

### Option C: View (Not Suitable)

A simple `SUM(weight * rate) / SUM(weight)` aggregate view would give wrong results. WAC cannot be computed from aggregates alone — it requires ordered history because selling doesn't change the rate.

**This approach is mathematically incorrect for WAC and should NOT be used.**

---

## Recommended Design: Option A

### `stock_summary` table

```sql
CREATE TABLE stock_summary (
    purity        VARCHAR(10)   PRIMARY KEY,
    total_weight  NUMERIC(10,3) NOT NULL DEFAULT 0,
    avg_rate      NUMERIC(10,2) NOT NULL DEFAULT 0,
    last_updated  TIMESTAMP     DEFAULT NOW()
);
```

### Trigger function

```sql
CREATE OR REPLACE FUNCTION trg_update_stock_summary()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    v_weight  NUMERIC;
    v_rate    NUMERIC;
    v_cur_wt  NUMERIC;
    v_cur_avg NUMERIC;
BEGIN
    v_weight := NEW.weight;
    v_rate   := COALESCE(NEW.rate, 0);

    -- Ensure a row exists for this purity
    INSERT INTO stock_summary (purity, total_weight, avg_rate)
    VALUES (NEW.purity, 0, 0)
    ON CONFLICT (purity) DO NOTHING;

    SELECT total_weight, avg_rate
    INTO v_cur_wt, v_cur_avg
    FROM stock_summary WHERE purity = NEW.purity;

    IF NEW.is_debit THEN
        -- Buying: recalculate WAC
        IF (v_cur_wt + v_weight) > 0 THEN
            UPDATE stock_summary SET
                avg_rate     = (v_cur_wt * v_cur_avg + v_weight * v_rate)
                               / (v_cur_wt + v_weight),
                total_weight = v_cur_wt + v_weight,
                last_updated = NOW()
            WHERE purity = NEW.purity;
        END IF;
    ELSE
        -- Selling: avg_rate unchanged, reduce weight
        UPDATE stock_summary SET
            total_weight = GREATEST(v_cur_wt - v_weight, 0),
            last_updated = NOW()
        WHERE purity = NEW.purity;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_stock_summary
    AFTER INSERT ON stock
    FOR EACH ROW EXECUTE FUNCTION trg_update_stock_summary();
```

### Query to read summary

```sql
SELECT purity, total_weight, avg_rate,
       ROUND(total_weight * avg_rate, 2) AS total_value
FROM stock_summary
ORDER BY purity;
```

---

## Edge Cases to Consider

| Case | Behaviour |
|---|---|
| First stock entry for a purity | UPSERT creates the row with WAC = incoming rate |
| Stock weight goes to 0 | avg_rate stays at last known value (not reset) |
| Selling more than available | `GREATEST(..., 0)` clamps at 0 — should add a validation check |
| DELETE a stock row | Trigger won't fire on DELETE — summary becomes stale. Need `recalculate_stock_summary()` utility. |
| UPDATE a stock row | Same as DELETE — summary won't auto-update |
| Bill reduces stock (optional, point 5) | Bill creation → subtract from stock_summary directly; avg_rate unchanged |

---

## What Is NOT Implemented Yet

- [ ] `stock_summary` table in `db_restructure.sql`
- [ ] `trg_update_stock_summary` trigger in `db_restructure.sql`
- [ ] `recalculate_stock_summary()` utility function (for correcting after edits)
- [ ] Backend API route to read `stock_summary`
- [ ] Frontend UI for stock summary display
- [ ] (Optional) Auto-reduce stock from `stock_summary` when a bill is created

---

## Notes

- The `stock` table's `purity` column is the grouping key (e.g. `'22ct'`, `'18ct'`, `'75ct'`).
- The `is_debit` column determines direction: `true` = buying (weight increases), `false` = selling (weight decreases).
- Purity values must be consistent — `'22ct'` and `'22CT'` would be treated as different purities.
