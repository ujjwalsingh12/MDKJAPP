-- ============================================================
-- GOLD INVOICING APP — RESTRUCTURED SCHEMA
-- Date: 2026-03-14
-- Run against: gold_db_test (fresh empty DB for battle testing)
-- Apply to gold_db_rajsi only after all tests pass.
-- ============================================================
-- Tables    : customer_details, bill, stock, cash, remarks, journal
-- Functions : generate_cust_id, insert_journal, update_journal, delete_journal
-- Triggers  : trg_customer_cust_id (BEFORE INSERT on customer_details)
-- ============================================================

SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;

-- ============================================================
-- 1. generate_cust_id  (must exist before customer_details trigger)
-- ============================================================

CREATE OR REPLACE FUNCTION generate_cust_id(
    p_name  VARCHAR,
    p_gstin VARCHAR
) RETURNS VARCHAR LANGUAGE plpgsql AS $$
DECLARE
    v_base  VARCHAR;
    v_count INT;
BEGIN
    -- If GSTIN provided, use it as the cust_id
    IF p_gstin IS NOT NULL AND TRIM(p_gstin) != '' THEN
        RETURN TRIM(p_gstin);
    END IF;

    -- Strip name to uppercase alphanumeric
    v_base := REGEXP_REPLACE(UPPER(TRIM(p_name)), '[^A-Z0-9]', '', 'g');

    -- Count existing walk-in customers with same base name
    SELECT COUNT(*) + 1 INTO v_count
    FROM customer_details
    WHERE REGEXP_REPLACE(UPPER(TRIM(name)), '[^A-Z0-9]', '', 'g') = v_base
      AND (gstin IS NULL OR TRIM(gstin) = '');

    RETURN v_base || '-' || v_count::TEXT;
END;
$$;

-- ============================================================
-- 2. TABLES
-- ============================================================

CREATE TABLE customer_details (
    cust_id  VARCHAR(50)  PRIMARY KEY,
    name     VARCHAR(100) NOT NULL,
    phone    VARCHAR(15),
    address  TEXT,
    email    VARCHAR(100),
    gstin    VARCHAR(15)
);

-- bill: one row per line item
-- Bill-level values (cgst_rate, sgst_rate, igst_rate, hallmarking) are
-- the same on every row of the same bill_no.
-- Totals are computed via SUM — NOT stored. See DB_CHANGES_REFERENCE.md.
CREATE TABLE bill (
    id            SERIAL        PRIMARY KEY,
    bill_no       VARCHAR(20)   NOT NULL,
    dated         DATE          NOT NULL DEFAULT CURRENT_DATE,
    cust_id       VARCHAR(50)   REFERENCES customer_details(cust_id),
    customer_name VARCHAR(255),
    description   TEXT,
    hsn_sac       VARCHAR(20),
    purity        VARCHAR(20),
    weight        NUMERIC(10,3) DEFAULT 0,
    rate          NUMERIC(10,2) DEFAULT 0,
    amount        NUMERIC(12,2) DEFAULT 0,   -- per-item taxable (weight × rate basis)
    cgst_rate     NUMERIC(5,2)  DEFAULT 0,   -- bill-level, same on all rows of this bill
    sgst_rate     NUMERIC(5,2)  DEFAULT 0,   -- bill-level, same on all rows of this bill
    igst_rate     NUMERIC(5,2)  DEFAULT 0,   -- bill-level, same on all rows of this bill
    hallmarking   NUMERIC(10,2) DEFAULT 0,   -- bill-level, same on all rows of this bill
    is_debit      BOOLEAN       DEFAULT TRUE,
    bank          BOOLEAN       DEFAULT FALSE,
    created_at    TIMESTAMP     DEFAULT NOW()
);

CREATE INDEX idx_bill_bill_no ON bill(bill_no);
CREATE INDEX idx_bill_cust_id ON bill(cust_id);
CREATE INDEX idx_bill_dated   ON bill(dated);

-- stock: absorbs old gold table — add rate, amount, description
CREATE TABLE stock (
    id          SERIAL        PRIMARY KEY,
    dated       DATE          NOT NULL DEFAULT CURRENT_DATE,
    purity      VARCHAR(10)   NOT NULL DEFAULT '75ct',
    weight      NUMERIC(10,3) NOT NULL DEFAULT 0,
    rate        NUMERIC(10,2) DEFAULT 0,
    amount      NUMERIC(12,2) DEFAULT 0,
    description TEXT,
    bank        BOOLEAN       DEFAULT FALSE,
    is_debit    BOOLEAN,
    cust_id     VARCHAR(50)   REFERENCES customer_details(cust_id)
);

CREATE TABLE cash (
    id        SERIAL        PRIMARY KEY,
    dated     DATE          NOT NULL,
    amount    NUMERIC(12,2) DEFAULT 0,
    bank      BOOLEAN       DEFAULT FALSE,
    is_debit  BOOLEAN,
    cust_id   VARCHAR(50)   REFERENCES customer_details(cust_id)
);

CREATE TABLE remarks (
    remark_id  SERIAL      PRIMARY KEY,
    remark     TEXT        NOT NULL,
    dated      DATE        DEFAULT CURRENT_DATE,
    cust_id    VARCHAR(50) REFERENCES customer_details(cust_id)
);

-- journal: central ledger for all events
-- entry_id  = source table PK for cash / stock / remarks
-- bill_no   = bill identifier for bill entries (entry_id is NULL for bills)
-- Each write appends a new row — never update existing journal rows.
CREATE TABLE journal (
    id          TIMESTAMP WITHOUT TIME ZONE PRIMARY KEY DEFAULT CURRENT_TIMESTAMP,
    entry_type  VARCHAR(20)   NOT NULL
                CHECK (entry_type IN ('stock', 'bill', 'remarks', 'cash')),
    entry_id    INTEGER,
    bill_no     VARCHAR(20),
    amount      NUMERIC(12,2) DEFAULT 0,
    dated       DATE          DEFAULT CURRENT_DATE,
    bank        BOOLEAN       DEFAULT FALSE,
    is_debit    BOOLEAN,
    cust_id     VARCHAR(50)   REFERENCES customer_details(cust_id)
);

CREATE INDEX idx_journal_entry_type ON journal(entry_type);
CREATE INDEX idx_journal_dated      ON journal(dated);
CREATE INDEX idx_journal_cust_id    ON journal(cust_id);
CREATE INDEX idx_journal_bill_no    ON journal(bill_no);

-- ============================================================
-- 3. TRIGGER: auto-generate cust_id on customer_details INSERT
-- ============================================================

CREATE OR REPLACE FUNCTION trg_set_customer_cust_id()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.cust_id IS NULL OR TRIM(NEW.cust_id) = '' THEN
        NEW.cust_id := generate_cust_id(NEW.name, NEW.gstin);
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_customer_cust_id
    BEFORE INSERT ON customer_details
    FOR EACH ROW EXECUTE FUNCTION trg_set_customer_cust_id();

-- ============================================================
-- 4. insert_journal
-- Handles: cash, stock, remarks, bill
-- For bill: Python insert_full_bill() inserts bill rows; this writes journal only.
-- ============================================================

CREATE OR REPLACE FUNCTION insert_journal(
    p_entry_type  VARCHAR,
    p_cust_id     VARCHAR  DEFAULT NULL,
    p_is_debit    BOOLEAN  DEFAULT NULL,
    p_dated       DATE     DEFAULT CURRENT_DATE,
    p_bank        BOOLEAN  DEFAULT FALSE,
    p_remark_text TEXT     DEFAULT NULL,   -- required for remarks
    p_bill_no     TEXT     DEFAULT NULL,   -- required for bill
    p_purity      TEXT     DEFAULT NULL,   -- for stock
    p_weight      NUMERIC  DEFAULT NULL,   -- for stock
    p_rate        NUMERIC  DEFAULT NULL,   -- for stock
    p_amount      NUMERIC  DEFAULT NULL,   -- cash amount / stock amount / bill grand_total
    p_description TEXT     DEFAULT NULL    -- for stock
) RETURNS TABLE(
    journal_ts  TIMESTAMP WITHOUT TIME ZONE,
    entry_type  VARCHAR,
    entry_id    INTEGER,
    bill_no     VARCHAR,
    amount      NUMERIC,
    is_debit    BOOLEAN
) LANGUAGE plpgsql AS $$
DECLARE
    v_entry_id INTEGER;
    v_amount   NUMERIC;
BEGIN
    IF p_entry_type IS NULL OR TRIM(p_entry_type) = '' THEN
        RAISE EXCEPTION 'entry_type is required';
    END IF;
    p_entry_type := LOWER(TRIM(p_entry_type));

    IF p_entry_type NOT IN ('bill', 'cash', 'stock', 'remarks') THEN
        RAISE EXCEPTION 'Invalid entry_type: %. Must be bill, cash, stock, or remarks', p_entry_type;
    END IF;

    CASE p_entry_type

        WHEN 'cash' THEN
            IF p_is_debit IS NULL THEN
                RAISE EXCEPTION 'is_debit is required for cash entries';
            END IF;
            IF p_amount IS NULL OR p_amount = 0 THEN
                RAISE EXCEPTION 'amount is required and non-zero for cash entries';
            END IF;
            INSERT INTO cash (cust_id, amount, dated, bank, is_debit)
            VALUES (p_cust_id, p_amount, p_dated, p_bank, p_is_debit)
            RETURNING id INTO v_entry_id;
            v_amount := p_amount;

        WHEN 'stock' THEN
            IF p_is_debit IS NULL THEN
                RAISE EXCEPTION 'is_debit is required for stock entries';
            END IF;
            IF p_weight IS NULL OR p_weight <= 0 THEN
                RAISE EXCEPTION 'weight must be positive for stock entries';
            END IF;
            INSERT INTO stock (cust_id, purity, weight, rate, amount, description, dated, bank, is_debit)
            VALUES (
                p_cust_id,
                p_purity,
                p_weight,
                COALESCE(p_rate, 0),
                COALESCE(p_amount, 0),
                p_description,
                p_dated,
                p_bank,
                p_is_debit
            )
            RETURNING id INTO v_entry_id;
            v_amount := COALESCE(p_amount, p_weight);

        WHEN 'remarks' THEN
            IF p_remark_text IS NULL OR TRIM(p_remark_text) = '' THEN
                RAISE EXCEPTION 'remark_text is required for remarks entries';
            END IF;
            INSERT INTO remarks (cust_id, remark, dated)
            VALUES (p_cust_id, TRIM(p_remark_text), p_dated)
            RETURNING remark_id INTO v_entry_id;
            v_amount := NULL;

        WHEN 'bill' THEN
            -- Bill rows already inserted by insert_full_bill() in Python.
            -- This only writes the journal audit row.
            IF p_bill_no IS NULL OR TRIM(p_bill_no) = '' THEN
                RAISE EXCEPTION 'bill_no is required for bill journal entries';
            END IF;
            IF p_is_debit IS NULL THEN
                RAISE EXCEPTION 'is_debit is required for bill entries';
            END IF;
            v_entry_id := NULL;
            v_amount   := p_amount;  -- grand_total passed from Python

    END CASE;

    -- Use CTE to avoid ambiguity between journal.entry_type column
    -- and the RETURNS TABLE output variable of the same name.
    -- (INSERT cannot appear in a regular subquery; CTE is required.)
    RETURN QUERY
    WITH ins AS (
        INSERT INTO journal (
            id, cust_id, entry_type, entry_id, bill_no,
            amount, dated, bank, is_debit
        )
        VALUES (
            NOW() + (random() * interval '1 millisecond'),
            p_cust_id,
            p_entry_type,
            v_entry_id,
            CASE WHEN p_entry_type = 'bill' THEN TRIM(p_bill_no) ELSE NULL END,
            v_amount,
            p_dated,
            p_bank,
            p_is_debit
        )
        RETURNING *
    )
    SELECT ins.id, ins.entry_type::VARCHAR, ins.entry_id, ins.bill_no::VARCHAR, ins.amount, ins.is_debit
    FROM ins;

EXCEPTION
    WHEN OTHERS THEN
        RAISE EXCEPTION 'insert_journal failed [%]: %', p_entry_type, SQLERRM;
END;
$$;

-- ============================================================
-- 5. update_journal
-- Handles: cash, stock, remarks
-- Bill updates are not supported — delete and re-submit instead.
-- ============================================================

CREATE OR REPLACE FUNCTION update_journal(
    p_entry_type  VARCHAR,
    p_entry_id    INTEGER,
    p_cust_id     VARCHAR  DEFAULT NULL,
    p_is_debit    BOOLEAN  DEFAULT NULL,
    p_dated       DATE     DEFAULT NULL,
    p_bank        BOOLEAN  DEFAULT NULL,
    p_remark_text TEXT     DEFAULT NULL,
    p_purity      TEXT     DEFAULT NULL,
    p_weight      NUMERIC  DEFAULT NULL,
    p_rate        NUMERIC  DEFAULT NULL,
    p_amount      NUMERIC  DEFAULT NULL,
    p_description TEXT     DEFAULT NULL
) RETURNS TABLE(
    journal_ts  TIMESTAMP WITHOUT TIME ZONE,
    entry_type  VARCHAR,
    entry_id    INTEGER,
    amount      NUMERIC,
    is_debit    BOOLEAN
) LANGUAGE plpgsql AS $$
DECLARE
    v_amount            NUMERIC;
    v_existing_cust_id  VARCHAR;
    v_existing_is_debit BOOLEAN;
    v_existing_dated    DATE;
    v_existing_bank     BOOLEAN;
    v_j                 RECORD;
BEGIN
    p_entry_type := LOWER(TRIM(p_entry_type));

    IF p_entry_type IS NULL OR p_entry_id IS NULL THEN
        RAISE EXCEPTION 'entry_type and entry_id are required';
    END IF;

    IF p_entry_type = 'bill' THEN
        RAISE EXCEPTION 'Bill entries cannot be updated via update_journal. Delete the bill and re-submit it instead.';
    END IF;

    CASE p_entry_type

        WHEN 'cash' THEN
            SELECT cash.cust_id, cash.is_debit, cash.dated, cash.bank
            INTO v_existing_cust_id, v_existing_is_debit, v_existing_dated, v_existing_bank
            FROM cash WHERE id = p_entry_id;
            IF NOT FOUND THEN
                RAISE EXCEPTION 'cash entry with id % not found', p_entry_id;
            END IF;

            UPDATE cash SET
                amount   = COALESCE(p_amount,   cash.amount),
                dated    = COALESCE(p_dated,    cash.dated),
                bank     = COALESCE(p_bank,     cash.bank),
                is_debit = COALESCE(p_is_debit, cash.is_debit),
                cust_id  = COALESCE(p_cust_id,  cash.cust_id)
            WHERE id = p_entry_id;
            v_amount := COALESCE(p_amount, 0);

        WHEN 'stock' THEN
            SELECT stock.cust_id, stock.is_debit, stock.dated, stock.bank
            INTO v_existing_cust_id, v_existing_is_debit, v_existing_dated, v_existing_bank
            FROM stock WHERE id = p_entry_id;
            IF NOT FOUND THEN
                RAISE EXCEPTION 'stock entry with id % not found', p_entry_id;
            END IF;

            UPDATE stock SET
                purity      = COALESCE(p_purity,      stock.purity),
                weight      = COALESCE(p_weight,      stock.weight),
                rate        = COALESCE(p_rate,        stock.rate),
                amount      = COALESCE(p_amount,      stock.amount),
                description = COALESCE(p_description, stock.description),
                dated       = COALESCE(p_dated,       stock.dated),
                bank        = COALESCE(p_bank,        stock.bank),
                is_debit    = COALESCE(p_is_debit,    stock.is_debit),
                cust_id     = COALESCE(p_cust_id,     stock.cust_id)
            WHERE id = p_entry_id;
            v_amount := COALESCE(p_amount, 0);

        WHEN 'remarks' THEN
            SELECT cust_id, dated
            INTO v_existing_cust_id, v_existing_dated
            FROM remarks WHERE remark_id = p_entry_id;
            IF NOT FOUND THEN
                RAISE EXCEPTION 'remark with id % not found', p_entry_id;
            END IF;

            UPDATE remarks SET
                remark  = COALESCE(NULLIF(TRIM(p_remark_text), ''), remarks.remark),
                dated   = COALESCE(p_dated,   remarks.dated),
                cust_id = COALESCE(p_cust_id, remarks.cust_id)
            WHERE remark_id = p_entry_id;
            v_existing_is_debit := NULL;
            v_existing_bank     := FALSE;
            v_amount            := NULL;

        ELSE
            RAISE EXCEPTION 'Unsupported entry_type for update_journal: %', p_entry_type;
    END CASE;

    p_is_debit := COALESCE(p_is_debit, v_existing_is_debit);
    p_cust_id  := COALESCE(p_cust_id,  v_existing_cust_id);
    p_dated    := COALESCE(p_dated,    v_existing_dated);
    p_bank     := COALESCE(p_bank,     v_existing_bank);

    -- Use RECORD variable to avoid ambiguity with RETURNS TABLE output columns.
    INSERT INTO journal (
        id, cust_id, entry_type, entry_id,
        amount, dated, bank, is_debit
    )
    VALUES (
        NOW() + (random() * interval '1 millisecond'),
        p_cust_id, p_entry_type, p_entry_id,
        v_amount, p_dated, p_bank, p_is_debit
    )
    RETURNING * INTO v_j;

    journal_ts := v_j.id;
    entry_type := v_j.entry_type;
    entry_id   := v_j.entry_id;
    amount     := v_j.amount;
    is_debit   := v_j.is_debit;
    RETURN NEXT;

EXCEPTION
    WHEN OTHERS THEN
        RAISE EXCEPTION 'update_journal failed [%]: %', p_entry_type, SQLERRM;
END;
$$;

-- ============================================================
-- 6. delete_journal
-- Handles: cash, stock, remarks, bill
-- Bill: deletes all rows with matching bill_no (pass p_bill_no).
-- Others: deletes single row by entry_id.
-- ============================================================

CREATE OR REPLACE FUNCTION delete_journal(
    p_entry_type  VARCHAR,
    p_entry_id    INTEGER DEFAULT NULL,   -- for cash / stock / remarks
    p_bill_no     TEXT    DEFAULT NULL    -- for bill
) RETURNS TABLE(
    journal_ts  TIMESTAMP WITHOUT TIME ZONE,
    entry_type  VARCHAR,
    entry_id    INTEGER,
    bill_no     VARCHAR,
    amount      NUMERIC,
    is_debit    BOOLEAN
) LANGUAGE plpgsql AS $$
DECLARE
    v_amount   NUMERIC;
    v_cust_id  VARCHAR;
    v_is_debit BOOLEAN;
    v_bank     BOOLEAN;
    v_dated    DATE;
BEGIN
    p_entry_type := LOWER(TRIM(p_entry_type));

    IF p_entry_type IS NULL THEN
        RAISE EXCEPTION 'entry_type is required';
    END IF;

    CASE p_entry_type

        WHEN 'bill' THEN
            IF p_bill_no IS NULL OR TRIM(p_bill_no) = '' THEN
                RAISE EXCEPTION 'bill_no is required for bill deletion';
            END IF;

            -- Compute grand_total before delete (table-qualify all cols to avoid ambiguity)
            SELECT
                SUM(b.amount) * (1 + MAX(b.cgst_rate)/100 + MAX(b.sgst_rate)/100 + MAX(b.igst_rate)/100)
                    + MAX(b.hallmarking),
                MAX(b.cust_id),
                BOOL_OR(b.is_debit),
                BOOL_OR(b.bank),
                MAX(b.dated)
            INTO v_amount, v_cust_id, v_is_debit, v_bank, v_dated
            FROM bill b
            WHERE b.bill_no = TRIM(p_bill_no);

            IF v_dated IS NULL THEN
                RAISE EXCEPTION 'bill_no % not found', p_bill_no;
            END IF;

            DELETE FROM bill WHERE bill.bill_no = TRIM(p_bill_no);

        WHEN 'cash' THEN
            IF p_entry_id IS NULL THEN
                RAISE EXCEPTION 'entry_id is required for cash deletion';
            END IF;
            SELECT cash.amount, cash.cust_id, cash.is_debit, cash.bank, cash.dated
            INTO v_amount, v_cust_id, v_is_debit, v_bank, v_dated
            FROM cash WHERE id = p_entry_id;
            IF NOT FOUND THEN
                RAISE EXCEPTION 'cash entry with id % not found', p_entry_id;
            END IF;
            DELETE FROM cash WHERE id = p_entry_id;

        WHEN 'stock' THEN
            IF p_entry_id IS NULL THEN
                RAISE EXCEPTION 'entry_id is required for stock deletion';
            END IF;
            SELECT stock.amount, stock.cust_id, stock.is_debit, stock.bank, stock.dated
            INTO v_amount, v_cust_id, v_is_debit, v_bank, v_dated
            FROM stock WHERE id = p_entry_id;
            IF NOT FOUND THEN
                RAISE EXCEPTION 'stock entry with id % not found', p_entry_id;
            END IF;
            DELETE FROM stock WHERE id = p_entry_id;

        WHEN 'remarks' THEN
            IF p_entry_id IS NULL THEN
                RAISE EXCEPTION 'entry_id is required for remarks deletion';
            END IF;
            SELECT cust_id, dated
            INTO v_cust_id, v_dated
            FROM remarks WHERE remark_id = p_entry_id;
            IF NOT FOUND THEN
                RAISE EXCEPTION 'remark with id % not found', p_entry_id;
            END IF;
            DELETE FROM remarks WHERE remark_id = p_entry_id;
            v_amount   := NULL;
            v_is_debit := NULL;
            v_bank     := FALSE;

        ELSE
            RAISE EXCEPTION 'Unsupported entry_type for delete_journal: %', p_entry_type;
    END CASE;

    -- Use CTE to avoid ambiguity between journal.entry_type column
    -- and the RETURNS TABLE output variable of the same name.
    RETURN QUERY
    WITH ins AS (
        INSERT INTO journal (
            id, cust_id, entry_type, entry_id, bill_no,
            amount, dated, bank, is_debit
        )
        VALUES (
            NOW() + (random() * interval '1 millisecond'),
            v_cust_id,
            p_entry_type,
            p_entry_id,
            CASE WHEN p_entry_type = 'bill' THEN TRIM(p_bill_no) ELSE NULL END,
            v_amount,
            COALESCE(v_dated, CURRENT_DATE),
            COALESCE(v_bank, FALSE),
            v_is_debit
        )
        RETURNING *
    )
    SELECT ins.id, ins.entry_type::VARCHAR, ins.entry_id, ins.bill_no::VARCHAR, ins.amount, ins.is_debit
    FROM ins;

EXCEPTION
    WHEN OTHERS THEN
        RAISE EXCEPTION 'delete_journal failed [%]: %', p_entry_type, SQLERRM;
END;
$$;

-- ============================================================
-- 7. stock_summary
-- One row per purity. Tracks running total weight and weighted
-- average cost (WAC). Updated automatically via trigger on
-- every INSERT into the stock table.
--
-- WAC formula (on buy):
--   new_avg = (old_weight * old_avg + new_weight * new_rate)
--             / (old_weight + new_weight)
-- On sell: avg_rate unchanged, total_weight decreases.
-- ============================================================

CREATE TABLE stock_summary (
    purity        VARCHAR(10)   PRIMARY KEY,
    total_weight  NUMERIC(10,3) NOT NULL DEFAULT 0,
    avg_rate      NUMERIC(10,2) NOT NULL DEFAULT 0,
    last_updated  TIMESTAMP     DEFAULT NOW()
);

-- ============================================================
-- 8. trg_update_stock_summary
-- Fires AFTER INSERT on stock.
-- ============================================================

CREATE OR REPLACE FUNCTION trg_update_stock_summary()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    v_cur_wt  NUMERIC;
    v_cur_avg NUMERIC;
    v_rate    NUMERIC;
BEGIN
    v_rate := COALESCE(NEW.rate, 0);

    -- Ensure a row exists for this purity (first-time UPSERT)
    INSERT INTO stock_summary (purity, total_weight, avg_rate)
    VALUES (NEW.purity, 0, 0)
    ON CONFLICT (purity) DO NOTHING;

    SELECT ss.total_weight, ss.avg_rate
    INTO v_cur_wt, v_cur_avg
    FROM stock_summary ss WHERE ss.purity = NEW.purity;

    IF NEW.is_debit THEN
        -- Buying: recalculate weighted average rate
        UPDATE stock_summary SET
            avg_rate     = CASE
                               WHEN (v_cur_wt + NEW.weight) > 0
                               THEN (v_cur_wt * v_cur_avg + NEW.weight * v_rate)
                                    / (v_cur_wt + NEW.weight)
                               ELSE 0
                           END,
            total_weight = v_cur_wt + NEW.weight,
            last_updated = NOW()
        WHERE purity = NEW.purity;
    ELSE
        -- Selling: avg_rate stays, reduce weight
        UPDATE stock_summary SET
            total_weight = GREATEST(v_cur_wt - NEW.weight, 0),
            last_updated = NOW()
        WHERE purity = NEW.purity;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_stock_summary
    AFTER INSERT ON stock
    FOR EACH ROW EXECUTE FUNCTION trg_update_stock_summary();

-- ============================================================
-- 9. recalculate_stock_summary
-- Utility: replays all stock rows in order (dated, id) and
-- recomputes WAC from scratch for every purity.
-- Use after any DELETE or UPDATE on the stock table.
-- ============================================================

CREATE OR REPLACE FUNCTION recalculate_stock_summary()
RETURNS TABLE(purity VARCHAR, total_weight NUMERIC, avg_rate NUMERIC)
LANGUAGE plpgsql AS $$
DECLARE
    r           RECORD;
    v_cur_wt    NUMERIC;
    v_cur_avg   NUMERIC;
BEGIN
    -- Wipe existing summary and replay from scratch
    DELETE FROM stock_summary;

    FOR r IN
        SELECT s.purity, s.weight, s.rate, s.is_debit
        FROM stock s
        ORDER BY s.dated, s.id
    LOOP
        -- Use ON CONFLICT ON CONSTRAINT to avoid ambiguity with RETURNS TABLE output var
        INSERT INTO stock_summary (purity, total_weight, avg_rate)
        VALUES (r.purity, 0, 0)
        ON CONFLICT ON CONSTRAINT stock_summary_pkey DO NOTHING;

        SELECT ss.total_weight, ss.avg_rate
        INTO v_cur_wt, v_cur_avg
        FROM stock_summary ss WHERE ss.purity = r.purity;

        IF r.is_debit THEN
            UPDATE stock_summary SET
                avg_rate     = CASE
                                   WHEN (v_cur_wt + r.weight) > 0
                                   THEN (v_cur_wt * v_cur_avg + r.weight * COALESCE(r.rate, 0))
                                        / (v_cur_wt + r.weight)
                                   ELSE 0
                               END,
                total_weight = v_cur_wt + r.weight,
                last_updated = NOW()
            WHERE stock_summary.purity = r.purity;
        ELSE
            UPDATE stock_summary SET
                total_weight = GREATEST(v_cur_wt - r.weight, 0),
                last_updated = NOW()
            WHERE stock_summary.purity = r.purity;
        END IF;
    END LOOP;

    RETURN QUERY
    SELECT ss.purity::VARCHAR, ss.total_weight, ss.avg_rate
    FROM stock_summary ss
    ORDER BY ss.purity;
END;
$$;
