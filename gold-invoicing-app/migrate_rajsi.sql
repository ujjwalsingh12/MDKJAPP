-- ============================================================
-- RAJSI DATA MIGRATION: old schema → new schema
-- Date: 2026-03-16
-- DB: gold_db_rajsi
-- Safe to re-run only after restoring backup on failure.
-- ============================================================

BEGIN;

-- ============================================================
-- 1. DROP OLD FUNCTIONS + TRIGGERS (CASCADE removes triggers)
-- ============================================================
DROP FUNCTION IF EXISTS unified_insert_journal_entry CASCADE;
DROP FUNCTION IF EXISTS unified_update_journal_entry CASCADE;
DROP FUNCTION IF EXISTS unified_delete_journal_entry CASCADE;
DROP FUNCTION IF EXISTS delete_cash_entry             CASCADE;
DROP FUNCTION IF EXISTS update_cash_entry             CASCADE;
DROP FUNCTION IF EXISTS log_journal_entry             CASCADE;
DROP FUNCTION IF EXISTS update_bill_credit_summary    CASCADE;
DROP FUNCTION IF EXISTS trg_set_customer_cust_id      CASCADE;
DROP FUNCTION IF EXISTS generate_cust_id              CASCADE;

-- ============================================================
-- 2. RENAME SEQUENCES THAT WOULD CONFLICT WITH NEW TABLES
--    (bill, cash, stock, remarks all get new SERIAL columns)
-- ============================================================
ALTER SEQUENCE IF EXISTS bill_id_seq           RENAME TO old_bill_id_seq;
ALTER SEQUENCE IF EXISTS cash_id_seq           RENAME TO old_cash_id_seq;
ALTER SEQUENCE IF EXISTS stock_id_seq          RENAME TO old_stock_id_seq;
ALTER SEQUENCE IF EXISTS remarks_remark_id_seq RENAME TO old_remarks_remark_id_seq;

-- ============================================================
-- 3. RENAME ALL OLD TABLES TO old_* PREFIX
-- ============================================================
ALTER TABLE customer_details    RENAME TO old_customer_details;
ALTER TABLE bill                RENAME TO old_bill;
ALTER TABLE bill_details        RENAME TO old_bill_details;
ALTER TABLE bill_credit_summary RENAME TO old_bill_credit_summary;
ALTER TABLE cash                RENAME TO old_cash;
ALTER TABLE stock               RENAME TO old_stock;
ALTER TABLE gold                RENAME TO old_gold;
ALTER TABLE remarks             RENAME TO old_remarks;
ALTER TABLE journal             RENAME TO old_journal;
ALTER TABLE journal_entry       RENAME TO old_journal_entry;

-- ============================================================
-- 4. CREATE NEW SCHEMA
--    (embedded from db_restructure.sql — identical to gold_db_test)
-- ============================================================

SET client_encoding = 'UTF8';

CREATE OR REPLACE FUNCTION generate_cust_id(
    p_name  VARCHAR,
    p_gstin VARCHAR
) RETURNS VARCHAR LANGUAGE plpgsql AS $$
DECLARE
    v_base  VARCHAR;
    v_count INT;
BEGIN
    IF p_gstin IS NOT NULL AND TRIM(p_gstin) != '' THEN
        RETURN TRIM(p_gstin);
    END IF;
    v_base := REGEXP_REPLACE(UPPER(TRIM(p_name)), '[^A-Z0-9]', '', 'g');
    SELECT COUNT(*) + 1 INTO v_count
    FROM customer_details
    WHERE REGEXP_REPLACE(UPPER(TRIM(name)), '[^A-Z0-9]', '', 'g') = v_base
      AND (gstin IS NULL OR TRIM(gstin) = '');
    RETURN v_base || '-' || v_count::TEXT;
END;
$$;

CREATE TABLE customer_details (
    cust_id  VARCHAR(50)  PRIMARY KEY,
    name     VARCHAR(100) NOT NULL,
    phone    VARCHAR(15),
    address  TEXT,
    email    VARCHAR(100),
    gstin    VARCHAR(15)
);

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
    amount        NUMERIC(12,2) DEFAULT 0,
    cgst_rate     NUMERIC(5,2)  DEFAULT 0,
    sgst_rate     NUMERIC(5,2)  DEFAULT 0,
    igst_rate     NUMERIC(5,2)  DEFAULT 0,
    hallmarking   NUMERIC(10,2) DEFAULT 0,
    is_debit      BOOLEAN       DEFAULT TRUE,
    bank          BOOLEAN       DEFAULT FALSE,
    created_at    TIMESTAMP     DEFAULT NOW()
);
CREATE INDEX idx_bill_bill_no ON bill(bill_no);
CREATE INDEX idx_bill_cust_id ON bill(cust_id);
CREATE INDEX idx_bill_dated   ON bill(dated);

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

CREATE OR REPLACE FUNCTION insert_journal(
    p_entry_type  VARCHAR,
    p_cust_id     VARCHAR  DEFAULT NULL,
    p_is_debit    BOOLEAN  DEFAULT NULL,
    p_dated       DATE     DEFAULT CURRENT_DATE,
    p_bank        BOOLEAN  DEFAULT FALSE,
    p_remark_text TEXT     DEFAULT NULL,
    p_bill_no     TEXT     DEFAULT NULL,
    p_purity      TEXT     DEFAULT NULL,
    p_weight      NUMERIC  DEFAULT NULL,
    p_rate        NUMERIC  DEFAULT NULL,
    p_amount      NUMERIC  DEFAULT NULL,
    p_description TEXT     DEFAULT NULL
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
            IF p_is_debit IS NULL THEN RAISE EXCEPTION 'is_debit is required for cash entries'; END IF;
            IF p_amount IS NULL OR p_amount = 0 THEN RAISE EXCEPTION 'amount is required and non-zero for cash entries'; END IF;
            INSERT INTO cash (cust_id, amount, dated, bank, is_debit)
            VALUES (p_cust_id, p_amount, p_dated, p_bank, p_is_debit)
            RETURNING id INTO v_entry_id;
            v_amount := p_amount;

        WHEN 'stock' THEN
            IF p_is_debit IS NULL THEN RAISE EXCEPTION 'is_debit is required for stock entries'; END IF;
            IF p_weight IS NULL OR p_weight <= 0 THEN RAISE EXCEPTION 'weight must be positive for stock entries'; END IF;
            INSERT INTO stock (cust_id, purity, weight, rate, amount, description, dated, bank, is_debit)
            VALUES (p_cust_id, p_purity, p_weight, COALESCE(p_rate,0), COALESCE(p_amount,0), p_description, p_dated, p_bank, p_is_debit)
            RETURNING id INTO v_entry_id;
            v_amount := COALESCE(p_amount, p_weight);

        WHEN 'remarks' THEN
            IF p_remark_text IS NULL OR TRIM(p_remark_text) = '' THEN RAISE EXCEPTION 'remark_text is required for remarks entries'; END IF;
            INSERT INTO remarks (cust_id, remark, dated)
            VALUES (p_cust_id, TRIM(p_remark_text), p_dated)
            RETURNING remark_id INTO v_entry_id;
            v_amount := NULL;

        WHEN 'bill' THEN
            IF p_bill_no IS NULL OR TRIM(p_bill_no) = '' THEN RAISE EXCEPTION 'bill_no is required for bill journal entries'; END IF;
            IF p_is_debit IS NULL THEN RAISE EXCEPTION 'is_debit is required for bill entries'; END IF;
            v_entry_id := NULL;
            v_amount   := p_amount;
    END CASE;

    RETURN QUERY
    WITH ins AS (
        INSERT INTO journal (id, cust_id, entry_type, entry_id, bill_no, amount, dated, bank, is_debit)
        VALUES (NOW() + (random() * interval '1 millisecond'), p_cust_id, p_entry_type, v_entry_id,
                CASE WHEN p_entry_type = 'bill' THEN TRIM(p_bill_no) ELSE NULL END,
                v_amount, p_dated, p_bank, p_is_debit)
        RETURNING *
    )
    SELECT ins.id, ins.entry_type::VARCHAR, ins.entry_id, ins.bill_no::VARCHAR, ins.amount, ins.is_debit
    FROM ins;

EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'insert_journal failed [%]: %', p_entry_type, SQLERRM;
END;
$$;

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
    IF p_entry_type IS NULL OR p_entry_id IS NULL THEN RAISE EXCEPTION 'entry_type and entry_id are required'; END IF;
    IF p_entry_type = 'bill' THEN RAISE EXCEPTION 'Bill entries cannot be updated via update_journal. Delete and re-submit instead.'; END IF;

    CASE p_entry_type
        WHEN 'cash' THEN
            SELECT cash.cust_id, cash.is_debit, cash.dated, cash.bank
            INTO v_existing_cust_id, v_existing_is_debit, v_existing_dated, v_existing_bank
            FROM cash WHERE id = p_entry_id;
            IF NOT FOUND THEN RAISE EXCEPTION 'cash entry with id % not found', p_entry_id; END IF;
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
            IF NOT FOUND THEN RAISE EXCEPTION 'stock entry with id % not found', p_entry_id; END IF;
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
            SELECT cust_id, dated INTO v_existing_cust_id, v_existing_dated
            FROM remarks WHERE remark_id = p_entry_id;
            IF NOT FOUND THEN RAISE EXCEPTION 'remark with id % not found', p_entry_id; END IF;
            UPDATE remarks SET
                remark  = COALESCE(NULLIF(TRIM(p_remark_text), ''), remarks.remark),
                dated   = COALESCE(p_dated,   remarks.dated),
                cust_id = COALESCE(p_cust_id, remarks.cust_id)
            WHERE remark_id = p_entry_id;
            v_existing_is_debit := NULL;
            v_existing_bank     := FALSE;
            v_amount            := NULL;

        ELSE RAISE EXCEPTION 'Unsupported entry_type for update_journal: %', p_entry_type;
    END CASE;

    p_is_debit := COALESCE(p_is_debit, v_existing_is_debit);
    p_cust_id  := COALESCE(p_cust_id,  v_existing_cust_id);
    p_dated    := COALESCE(p_dated,    v_existing_dated);
    p_bank     := COALESCE(p_bank,     v_existing_bank);

    INSERT INTO journal (id, cust_id, entry_type, entry_id, amount, dated, bank, is_debit)
    VALUES (NOW() + (random() * interval '1 millisecond'), p_cust_id, p_entry_type, p_entry_id,
            v_amount, p_dated, p_bank, p_is_debit)
    RETURNING * INTO v_j;

    journal_ts := v_j.id;
    entry_type := v_j.entry_type;
    entry_id   := v_j.entry_id;
    amount     := v_j.amount;
    is_debit   := v_j.is_debit;
    RETURN NEXT;

EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'update_journal failed [%]: %', p_entry_type, SQLERRM;
END;
$$;

CREATE OR REPLACE FUNCTION delete_journal(
    p_entry_type  VARCHAR,
    p_entry_id    INTEGER DEFAULT NULL,
    p_bill_no     TEXT    DEFAULT NULL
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
    IF p_entry_type IS NULL THEN RAISE EXCEPTION 'entry_type is required'; END IF;

    CASE p_entry_type
        WHEN 'bill' THEN
            IF p_bill_no IS NULL OR TRIM(p_bill_no) = '' THEN RAISE EXCEPTION 'bill_no is required for bill deletion'; END IF;
            SELECT SUM(b.amount) * (1 + MAX(b.cgst_rate)/100 + MAX(b.sgst_rate)/100 + MAX(b.igst_rate)/100) + MAX(b.hallmarking),
                   MAX(b.cust_id), BOOL_OR(b.is_debit), BOOL_OR(b.bank), MAX(b.dated)
            INTO v_amount, v_cust_id, v_is_debit, v_bank, v_dated
            FROM bill b WHERE b.bill_no = TRIM(p_bill_no);
            IF v_dated IS NULL THEN RAISE EXCEPTION 'bill_no % not found', p_bill_no; END IF;
            DELETE FROM bill WHERE bill.bill_no = TRIM(p_bill_no);

        WHEN 'cash' THEN
            IF p_entry_id IS NULL THEN RAISE EXCEPTION 'entry_id is required for cash deletion'; END IF;
            SELECT cash.amount, cash.cust_id, cash.is_debit, cash.bank, cash.dated
            INTO v_amount, v_cust_id, v_is_debit, v_bank, v_dated FROM cash WHERE id = p_entry_id;
            IF NOT FOUND THEN RAISE EXCEPTION 'cash entry with id % not found', p_entry_id; END IF;
            DELETE FROM cash WHERE id = p_entry_id;

        WHEN 'stock' THEN
            IF p_entry_id IS NULL THEN RAISE EXCEPTION 'entry_id is required for stock deletion'; END IF;
            SELECT stock.amount, stock.cust_id, stock.is_debit, stock.bank, stock.dated
            INTO v_amount, v_cust_id, v_is_debit, v_bank, v_dated FROM stock WHERE id = p_entry_id;
            IF NOT FOUND THEN RAISE EXCEPTION 'stock entry with id % not found', p_entry_id; END IF;
            DELETE FROM stock WHERE id = p_entry_id;

        WHEN 'remarks' THEN
            IF p_entry_id IS NULL THEN RAISE EXCEPTION 'entry_id is required for remarks deletion'; END IF;
            SELECT cust_id, dated INTO v_cust_id, v_dated FROM remarks WHERE remark_id = p_entry_id;
            IF NOT FOUND THEN RAISE EXCEPTION 'remark with id % not found', p_entry_id; END IF;
            DELETE FROM remarks WHERE remark_id = p_entry_id;
            v_amount := NULL; v_is_debit := NULL; v_bank := FALSE;

        ELSE RAISE EXCEPTION 'Unsupported entry_type for delete_journal: %', p_entry_type;
    END CASE;

    RETURN QUERY
    WITH ins AS (
        INSERT INTO journal (id, cust_id, entry_type, entry_id, bill_no, amount, dated, bank, is_debit)
        VALUES (NOW() + (random() * interval '1 millisecond'), v_cust_id, p_entry_type, p_entry_id,
                CASE WHEN p_entry_type = 'bill' THEN TRIM(p_bill_no) ELSE NULL END,
                v_amount, COALESCE(v_dated, CURRENT_DATE), COALESCE(v_bank, FALSE), v_is_debit)
        RETURNING *
    )
    SELECT ins.id, ins.entry_type::VARCHAR, ins.entry_id, ins.bill_no::VARCHAR, ins.amount, ins.is_debit
    FROM ins;

EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'delete_journal failed [%]: %', p_entry_type, SQLERRM;
END;
$$;

CREATE TABLE stock_summary (
    purity        VARCHAR(10)   PRIMARY KEY,
    total_weight  NUMERIC(10,3) NOT NULL DEFAULT 0,
    avg_rate      NUMERIC(10,2) NOT NULL DEFAULT 0,
    last_updated  TIMESTAMP     DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION trg_update_stock_summary()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    v_cur_wt  NUMERIC;
    v_cur_avg NUMERIC;
    v_rate    NUMERIC;
BEGIN
    v_rate := COALESCE(NEW.rate, 0);
    INSERT INTO stock_summary (purity, total_weight, avg_rate)
    VALUES (NEW.purity, 0, 0) ON CONFLICT (purity) DO NOTHING;
    SELECT ss.total_weight, ss.avg_rate INTO v_cur_wt, v_cur_avg FROM stock_summary ss WHERE ss.purity = NEW.purity;
    IF NEW.is_debit THEN
        UPDATE stock_summary SET
            avg_rate     = CASE WHEN (v_cur_wt + NEW.weight) > 0
                               THEN (v_cur_wt * v_cur_avg + NEW.weight * v_rate) / (v_cur_wt + NEW.weight)
                               ELSE 0 END,
            total_weight = v_cur_wt + NEW.weight,
            last_updated = NOW()
        WHERE purity = NEW.purity;
    ELSE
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

CREATE OR REPLACE FUNCTION recalculate_stock_summary()
RETURNS TABLE(purity VARCHAR, total_weight NUMERIC, avg_rate NUMERIC)
LANGUAGE plpgsql AS $$
DECLARE
    r         RECORD;
    v_cur_wt  NUMERIC;
    v_cur_avg NUMERIC;
BEGIN
    DELETE FROM stock_summary;
    FOR r IN SELECT s.purity, s.weight, s.rate, s.is_debit FROM stock s ORDER BY s.dated, s.id LOOP
        INSERT INTO stock_summary (purity, total_weight, avg_rate) VALUES (r.purity, 0, 0)
        ON CONFLICT ON CONSTRAINT stock_summary_pkey DO NOTHING;
        SELECT ss.total_weight, ss.avg_rate INTO v_cur_wt, v_cur_avg FROM stock_summary ss WHERE ss.purity = r.purity;
        IF r.is_debit THEN
            UPDATE stock_summary SET
                avg_rate     = CASE WHEN (v_cur_wt + r.weight) > 0
                                   THEN (v_cur_wt * v_cur_avg + r.weight * COALESCE(r.rate,0)) / (v_cur_wt + r.weight)
                                   ELSE 0 END,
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
    RETURN QUERY SELECT ss.purity::VARCHAR, ss.total_weight, ss.avg_rate FROM stock_summary ss ORDER BY ss.purity;
END;
$$;

-- ============================================================
-- 5. MIGRATE DATA
-- ============================================================

-- 5a. customer_details (disable trigger — preserve cust_id as-is)
ALTER TABLE customer_details DISABLE TRIGGER trg_customer_cust_id;
INSERT INTO customer_details (cust_id, name, phone, address, email, gstin)
SELECT cust_id, name, phone, address, email, gstin
FROM old_customer_details;
ALTER TABLE customer_details ENABLE TRIGGER trg_customer_cust_id;

-- 5b. cash (drop gstin, keep all else)
INSERT INTO cash (id, dated, amount, bank, is_debit, cust_id)
SELECT id, dated, amount, bank, is_debit, cust_id
FROM old_cash;
SELECT setval('cash_id_seq', GREATEST((SELECT COALESCE(MAX(id), 0) FROM cash), 1));

-- 5c. remarks (add dated = CURRENT_DATE — old table had no dated column)
INSERT INTO remarks (remark_id, remark, dated, cust_id)
SELECT remark_id, remark, CURRENT_DATE, cust_id
FROM old_remarks;
SELECT setval('remarks_remark_id_seq', GREATEST((SELECT COALESCE(MAX(remark_id), 0) FROM remarks), 1));

-- 5d. stock (add rate=0, amount=0, description=NULL; absorb old_gold too)
ALTER TABLE stock DISABLE TRIGGER trg_stock_summary;
INSERT INTO stock (id, dated, purity, weight, rate, amount, description, bank, is_debit, cust_id)
SELECT id, dated, purity, weight, 0, 0, NULL, bank, is_debit, cust_id
FROM old_stock
UNION ALL
SELECT id + 10000, dated, purity, weight, 0, 0, NULL, is_bank, is_debit, cust_id
FROM old_gold;
ALTER TABLE stock ENABLE TRIGGER trg_stock_summary;
SELECT setval('stock_id_seq', GREATEST((SELECT COALESCE(MAX(id), 0) FROM stock), 1));
-- Recalculate WAC from migrated rows (handles buy/sell history properly)
SELECT recalculate_stock_summary();

-- 5e. bill (from old_bill_details — per-item rows, NOT old_bill)
INSERT INTO bill (id, bill_no, dated, cust_id, customer_name, description, hsn_sac, purity,
                  weight, rate, amount, cgst_rate, sgst_rate, igst_rate, hallmarking,
                  is_debit, bank, created_at)
SELECT id, bill_no, dated, cust_id, customer_name, description, hsn_sac, purity,
       weight, rate, amount, cgst_rate, sgst_rate, igst_rate, hallmarking,
       is_debit, bank, created_at
FROM old_bill_details;
SELECT setval('bill_id_seq', GREATEST((SELECT COALESCE(MAX(id), 0) FROM bill), 1));

-- 5f. journal
--   • 'gold'    → 'stock'
--   • 'remarks' → entry_id = old remark_id column (old journal had separate remark_id FK)
--   • 'bill'    → bill_no  looked up from old_bill (old single-row-per-bill table)
--   • timestamp collision guard: add random microseconds (same as stored proc)
INSERT INTO journal (id, entry_type, entry_id, bill_no, amount, dated, bank, is_debit, cust_id)
SELECT
    j.id,
    CASE WHEN j.entry_type = 'gold' THEN 'stock' ELSE j.entry_type END,
    CASE WHEN j.entry_type = 'remarks' THEN j.remark_id ELSE j.entry_id END,
    CASE WHEN j.entry_type = 'bill'    THEN ob.bill_no   ELSE NULL END,
    j.amount,
    j.dated,
    j.bank,
    j.is_debit,
    j.cust_id
FROM old_journal j
LEFT JOIN old_bill ob ON j.entry_type = 'bill' AND ob.id = j.entry_id;

-- ============================================================
-- 6. DROP OLD TABLES (CASCADE drops FK constraints + sequences)
-- ============================================================
DROP TABLE old_bill_credit_summary CASCADE;
DROP TABLE old_journal_entry       CASCADE;
DROP TABLE old_bill                CASCADE;
DROP TABLE old_bill_details        CASCADE;
DROP TABLE old_gold                CASCADE;
DROP TABLE old_stock               CASCADE;
DROP TABLE old_cash                CASCADE;
DROP TABLE old_remarks             CASCADE;
DROP TABLE old_journal             CASCADE;
DROP TABLE old_customer_details    CASCADE;

COMMIT;

-- Verify
SELECT 'customer_details' AS t, COUNT(*) FROM customer_details
UNION ALL SELECT 'bill',         COUNT(*) FROM bill
UNION ALL SELECT 'stock',        COUNT(*) FROM stock
UNION ALL SELECT 'cash',         COUNT(*) FROM cash
UNION ALL SELECT 'remarks',      COUNT(*) FROM remarks
UNION ALL SELECT 'journal',      COUNT(*) FROM journal
UNION ALL SELECT 'stock_summary',COUNT(*) FROM stock_summary;
