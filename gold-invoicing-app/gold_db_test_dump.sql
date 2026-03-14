--
-- PostgreSQL database dump
--

-- Dumped from database version 15.13 (Debian 15.13-1.pgdg120+1)
-- Dumped by pg_dump version 15.13 (Debian 15.13-1.pgdg120+1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

ALTER TABLE IF EXISTS ONLY public.stock DROP CONSTRAINT IF EXISTS stock_cust_id_fkey;
ALTER TABLE IF EXISTS ONLY public.remarks DROP CONSTRAINT IF EXISTS remarks_cust_id_fkey;
ALTER TABLE IF EXISTS ONLY public.journal DROP CONSTRAINT IF EXISTS journal_cust_id_fkey;
ALTER TABLE IF EXISTS ONLY public.cash DROP CONSTRAINT IF EXISTS cash_cust_id_fkey;
ALTER TABLE IF EXISTS ONLY public.bill DROP CONSTRAINT IF EXISTS bill_cust_id_fkey;
DROP TRIGGER IF EXISTS trg_stock_summary ON public.stock;
DROP TRIGGER IF EXISTS trg_customer_cust_id ON public.customer_details;
DROP INDEX IF EXISTS public.idx_journal_entry_type;
DROP INDEX IF EXISTS public.idx_journal_dated;
DROP INDEX IF EXISTS public.idx_journal_cust_id;
DROP INDEX IF EXISTS public.idx_journal_bill_no;
DROP INDEX IF EXISTS public.idx_bill_dated;
DROP INDEX IF EXISTS public.idx_bill_cust_id;
DROP INDEX IF EXISTS public.idx_bill_bill_no;
ALTER TABLE IF EXISTS ONLY public.stock_summary DROP CONSTRAINT IF EXISTS stock_summary_pkey;
ALTER TABLE IF EXISTS ONLY public.stock DROP CONSTRAINT IF EXISTS stock_pkey;
ALTER TABLE IF EXISTS ONLY public.remarks DROP CONSTRAINT IF EXISTS remarks_pkey;
ALTER TABLE IF EXISTS ONLY public.journal DROP CONSTRAINT IF EXISTS journal_pkey;
ALTER TABLE IF EXISTS ONLY public.customer_details DROP CONSTRAINT IF EXISTS customer_details_pkey;
ALTER TABLE IF EXISTS ONLY public.cash DROP CONSTRAINT IF EXISTS cash_pkey;
ALTER TABLE IF EXISTS ONLY public.bill DROP CONSTRAINT IF EXISTS bill_pkey;
ALTER TABLE IF EXISTS public.stock ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.remarks ALTER COLUMN remark_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.cash ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.bill ALTER COLUMN id DROP DEFAULT;
DROP TABLE IF EXISTS public.stock_summary;
DROP SEQUENCE IF EXISTS public.stock_id_seq;
DROP TABLE IF EXISTS public.stock;
DROP SEQUENCE IF EXISTS public.remarks_remark_id_seq;
DROP TABLE IF EXISTS public.remarks;
DROP TABLE IF EXISTS public.journal;
DROP TABLE IF EXISTS public.customer_details;
DROP SEQUENCE IF EXISTS public.cash_id_seq;
DROP TABLE IF EXISTS public.cash;
DROP SEQUENCE IF EXISTS public.bill_id_seq;
DROP TABLE IF EXISTS public.bill;
DROP FUNCTION IF EXISTS public.update_journal(p_entry_type character varying, p_entry_id integer, p_cust_id character varying, p_is_debit boolean, p_dated date, p_bank boolean, p_remark_text text, p_purity text, p_weight numeric, p_rate numeric, p_amount numeric, p_description text);
DROP FUNCTION IF EXISTS public.trg_update_stock_summary();
DROP FUNCTION IF EXISTS public.trg_set_customer_cust_id();
DROP FUNCTION IF EXISTS public.recalculate_stock_summary();
DROP FUNCTION IF EXISTS public.insert_journal(p_entry_type character varying, p_cust_id character varying, p_is_debit boolean, p_dated date, p_bank boolean, p_remark_text text, p_bill_no text, p_purity text, p_weight numeric, p_rate numeric, p_amount numeric, p_description text);
DROP FUNCTION IF EXISTS public.generate_cust_id(p_name character varying, p_gstin character varying);
DROP FUNCTION IF EXISTS public.delete_journal(p_entry_type character varying, p_entry_id integer, p_bill_no text);
--
-- Name: delete_journal(character varying, integer, text); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.delete_journal(p_entry_type character varying, p_entry_id integer DEFAULT NULL::integer, p_bill_no text DEFAULT NULL::text) RETURNS TABLE(journal_ts timestamp without time zone, entry_type character varying, entry_id integer, bill_no character varying, amount numeric, is_debit boolean)
    LANGUAGE plpgsql
    AS $$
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


ALTER FUNCTION public.delete_journal(p_entry_type character varying, p_entry_id integer, p_bill_no text) OWNER TO postgres;

--
-- Name: generate_cust_id(character varying, character varying); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.generate_cust_id(p_name character varying, p_gstin character varying) RETURNS character varying
    LANGUAGE plpgsql
    AS $$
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


ALTER FUNCTION public.generate_cust_id(p_name character varying, p_gstin character varying) OWNER TO postgres;

--
-- Name: insert_journal(character varying, character varying, boolean, date, boolean, text, text, text, numeric, numeric, numeric, text); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.insert_journal(p_entry_type character varying, p_cust_id character varying DEFAULT NULL::character varying, p_is_debit boolean DEFAULT NULL::boolean, p_dated date DEFAULT CURRENT_DATE, p_bank boolean DEFAULT false, p_remark_text text DEFAULT NULL::text, p_bill_no text DEFAULT NULL::text, p_purity text DEFAULT NULL::text, p_weight numeric DEFAULT NULL::numeric, p_rate numeric DEFAULT NULL::numeric, p_amount numeric DEFAULT NULL::numeric, p_description text DEFAULT NULL::text) RETURNS TABLE(journal_ts timestamp without time zone, entry_type character varying, entry_id integer, bill_no character varying, amount numeric, is_debit boolean)
    LANGUAGE plpgsql
    AS $$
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


ALTER FUNCTION public.insert_journal(p_entry_type character varying, p_cust_id character varying, p_is_debit boolean, p_dated date, p_bank boolean, p_remark_text text, p_bill_no text, p_purity text, p_weight numeric, p_rate numeric, p_amount numeric, p_description text) OWNER TO postgres;

--
-- Name: recalculate_stock_summary(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.recalculate_stock_summary() RETURNS TABLE(purity character varying, total_weight numeric, avg_rate numeric)
    LANGUAGE plpgsql
    AS $$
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


ALTER FUNCTION public.recalculate_stock_summary() OWNER TO postgres;

--
-- Name: trg_set_customer_cust_id(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.trg_set_customer_cust_id() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NEW.cust_id IS NULL OR TRIM(NEW.cust_id) = '' THEN
        NEW.cust_id := generate_cust_id(NEW.name, NEW.gstin);
    END IF;
    RETURN NEW;
END;
$$;


ALTER FUNCTION public.trg_set_customer_cust_id() OWNER TO postgres;

--
-- Name: trg_update_stock_summary(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.trg_update_stock_summary() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


ALTER FUNCTION public.trg_update_stock_summary() OWNER TO postgres;

--
-- Name: update_journal(character varying, integer, character varying, boolean, date, boolean, text, text, numeric, numeric, numeric, text); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.update_journal(p_entry_type character varying, p_entry_id integer, p_cust_id character varying DEFAULT NULL::character varying, p_is_debit boolean DEFAULT NULL::boolean, p_dated date DEFAULT NULL::date, p_bank boolean DEFAULT NULL::boolean, p_remark_text text DEFAULT NULL::text, p_purity text DEFAULT NULL::text, p_weight numeric DEFAULT NULL::numeric, p_rate numeric DEFAULT NULL::numeric, p_amount numeric DEFAULT NULL::numeric, p_description text DEFAULT NULL::text) RETURNS TABLE(journal_ts timestamp without time zone, entry_type character varying, entry_id integer, amount numeric, is_debit boolean)
    LANGUAGE plpgsql
    AS $$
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


ALTER FUNCTION public.update_journal(p_entry_type character varying, p_entry_id integer, p_cust_id character varying, p_is_debit boolean, p_dated date, p_bank boolean, p_remark_text text, p_purity text, p_weight numeric, p_rate numeric, p_amount numeric, p_description text) OWNER TO postgres;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: bill; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.bill (
    id integer NOT NULL,
    bill_no character varying(20) NOT NULL,
    dated date DEFAULT CURRENT_DATE NOT NULL,
    cust_id character varying(50),
    customer_name character varying(255),
    description text,
    hsn_sac character varying(20),
    purity character varying(20),
    weight numeric(10,3) DEFAULT 0,
    rate numeric(10,2) DEFAULT 0,
    amount numeric(12,2) DEFAULT 0,
    cgst_rate numeric(5,2) DEFAULT 0,
    sgst_rate numeric(5,2) DEFAULT 0,
    igst_rate numeric(5,2) DEFAULT 0,
    hallmarking numeric(10,2) DEFAULT 0,
    is_debit boolean DEFAULT true,
    bank boolean DEFAULT false,
    created_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.bill OWNER TO postgres;

--
-- Name: bill_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.bill_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE public.bill_id_seq OWNER TO postgres;

--
-- Name: bill_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.bill_id_seq OWNED BY public.bill.id;


--
-- Name: cash; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.cash (
    id integer NOT NULL,
    dated date NOT NULL,
    amount numeric(12,2) DEFAULT 0,
    bank boolean DEFAULT false,
    is_debit boolean,
    cust_id character varying(50)
);


ALTER TABLE public.cash OWNER TO postgres;

--
-- Name: cash_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.cash_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE public.cash_id_seq OWNER TO postgres;

--
-- Name: cash_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.cash_id_seq OWNED BY public.cash.id;


--
-- Name: customer_details; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.customer_details (
    cust_id character varying(50) NOT NULL,
    name character varying(100) NOT NULL,
    phone character varying(15),
    address text,
    email character varying(100),
    gstin character varying(15)
);


ALTER TABLE public.customer_details OWNER TO postgres;

--
-- Name: journal; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.journal (
    id timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    entry_type character varying(20) NOT NULL,
    entry_id integer,
    bill_no character varying(20),
    amount numeric(12,2) DEFAULT 0,
    dated date DEFAULT CURRENT_DATE,
    bank boolean DEFAULT false,
    is_debit boolean,
    cust_id character varying(50),
    CONSTRAINT journal_entry_type_check CHECK (((entry_type)::text = ANY ((ARRAY['stock'::character varying, 'bill'::character varying, 'remarks'::character varying, 'cash'::character varying])::text[])))
);


ALTER TABLE public.journal OWNER TO postgres;

--
-- Name: remarks; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.remarks (
    remark_id integer NOT NULL,
    remark text NOT NULL,
    dated date DEFAULT CURRENT_DATE,
    cust_id character varying(50)
);


ALTER TABLE public.remarks OWNER TO postgres;

--
-- Name: remarks_remark_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.remarks_remark_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE public.remarks_remark_id_seq OWNER TO postgres;

--
-- Name: remarks_remark_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.remarks_remark_id_seq OWNED BY public.remarks.remark_id;


--
-- Name: stock; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.stock (
    id integer NOT NULL,
    dated date DEFAULT CURRENT_DATE NOT NULL,
    purity character varying(10) DEFAULT '75ct'::character varying NOT NULL,
    weight numeric(10,3) DEFAULT 0 NOT NULL,
    rate numeric(10,2) DEFAULT 0,
    amount numeric(12,2) DEFAULT 0,
    description text,
    bank boolean DEFAULT false,
    is_debit boolean,
    cust_id character varying(50)
);


ALTER TABLE public.stock OWNER TO postgres;

--
-- Name: stock_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.stock_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE public.stock_id_seq OWNER TO postgres;

--
-- Name: stock_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.stock_id_seq OWNED BY public.stock.id;


--
-- Name: stock_summary; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.stock_summary (
    purity character varying(10) NOT NULL,
    total_weight numeric(10,3) DEFAULT 0 NOT NULL,
    avg_rate numeric(10,2) DEFAULT 0 NOT NULL,
    last_updated timestamp without time zone DEFAULT now()
);


ALTER TABLE public.stock_summary OWNER TO postgres;

--
-- Name: bill id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.bill ALTER COLUMN id SET DEFAULT nextval('public.bill_id_seq'::regclass);


--
-- Name: cash id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cash ALTER COLUMN id SET DEFAULT nextval('public.cash_id_seq'::regclass);


--
-- Name: remarks remark_id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.remarks ALTER COLUMN remark_id SET DEFAULT nextval('public.remarks_remark_id_seq'::regclass);


--
-- Name: stock id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.stock ALTER COLUMN id SET DEFAULT nextval('public.stock_id_seq'::regclass);


--
-- Data for Name: bill; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.bill (id, bill_no, dated, cust_id, customer_name, description, hsn_sac, purity, weight, rate, amount, cgst_rate, sgst_rate, igst_rate, hallmarking, is_debit, bank, created_at) FROM stdin;
\.


--
-- Data for Name: cash; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.cash (id, dated, amount, bank, is_debit, cust_id) FROM stdin;
\.


--
-- Data for Name: customer_details; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.customer_details (cust_id, name, phone, address, email, gstin) FROM stdin;
TESTSUPPLIER-1	Test Supplier	\N	\N	\N	\N
\.


--
-- Data for Name: journal; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.journal (id, entry_type, entry_id, bill_no, amount, dated, bank, is_debit, cust_id) FROM stdin;
2026-03-14 13:36:07.752799	stock	1	\N	200.00	2026-03-14	f	t	TESTSUPPLIER-1
2026-03-14 13:36:07.753253	stock	2	\N	400.00	2026-03-14	f	t	TESTSUPPLIER-1
2026-03-14 13:36:07.75292	stock	3	\N	0.00	2026-03-14	f	f	TESTSUPPLIER-1
2026-03-14 13:36:07.753361	stock	4	\N	1200.00	2026-03-14	f	t	TESTSUPPLIER-1
2026-03-14 13:36:23.530118	stock	5	\N	22500.00	2026-03-14	f	t	TESTSUPPLIER-1
\.


--
-- Data for Name: remarks; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.remarks (remark_id, remark, dated, cust_id) FROM stdin;
\.


--
-- Data for Name: stock; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.stock (id, dated, purity, weight, rate, amount, description, bank, is_debit, cust_id) FROM stdin;
1	2026-03-14	22ct	10.000	20.00	200.00	First buy	f	t	TESTSUPPLIER-1
2	2026-03-14	22ct	10.000	40.00	400.00	Second buy	f	t	TESTSUPPLIER-1
3	2026-03-14	22ct	10.000	0.00	0.00	Sell	f	f	TESTSUPPLIER-1
4	2026-03-14	22ct	20.000	60.00	1200.00	Third buy	f	t	TESTSUPPLIER-1
5	2026-03-14	18ct	5.000	4500.00	22500.00	18ct buy	f	t	TESTSUPPLIER-1
\.


--
-- Data for Name: stock_summary; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.stock_summary (purity, total_weight, avg_rate, last_updated) FROM stdin;
22ct	30.000	50.00	2026-03-14 13:36:07.752747
18ct	5.000	4500.00	2026-03-14 13:36:23.529689
\.


--
-- Name: bill_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.bill_id_seq', 1, false);


--
-- Name: cash_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.cash_id_seq', 1, false);


--
-- Name: remarks_remark_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.remarks_remark_id_seq', 1, false);


--
-- Name: stock_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.stock_id_seq', 5, true);


--
-- Name: bill bill_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.bill
    ADD CONSTRAINT bill_pkey PRIMARY KEY (id);


--
-- Name: cash cash_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cash
    ADD CONSTRAINT cash_pkey PRIMARY KEY (id);


--
-- Name: customer_details customer_details_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.customer_details
    ADD CONSTRAINT customer_details_pkey PRIMARY KEY (cust_id);


--
-- Name: journal journal_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.journal
    ADD CONSTRAINT journal_pkey PRIMARY KEY (id);


--
-- Name: remarks remarks_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.remarks
    ADD CONSTRAINT remarks_pkey PRIMARY KEY (remark_id);


--
-- Name: stock stock_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.stock
    ADD CONSTRAINT stock_pkey PRIMARY KEY (id);


--
-- Name: stock_summary stock_summary_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.stock_summary
    ADD CONSTRAINT stock_summary_pkey PRIMARY KEY (purity);


--
-- Name: idx_bill_bill_no; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_bill_bill_no ON public.bill USING btree (bill_no);


--
-- Name: idx_bill_cust_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_bill_cust_id ON public.bill USING btree (cust_id);


--
-- Name: idx_bill_dated; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_bill_dated ON public.bill USING btree (dated);


--
-- Name: idx_journal_bill_no; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_journal_bill_no ON public.journal USING btree (bill_no);


--
-- Name: idx_journal_cust_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_journal_cust_id ON public.journal USING btree (cust_id);


--
-- Name: idx_journal_dated; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_journal_dated ON public.journal USING btree (dated);


--
-- Name: idx_journal_entry_type; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_journal_entry_type ON public.journal USING btree (entry_type);


--
-- Name: customer_details trg_customer_cust_id; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_customer_cust_id BEFORE INSERT ON public.customer_details FOR EACH ROW EXECUTE FUNCTION public.trg_set_customer_cust_id();


--
-- Name: stock trg_stock_summary; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_stock_summary AFTER INSERT ON public.stock FOR EACH ROW EXECUTE FUNCTION public.trg_update_stock_summary();


--
-- Name: bill bill_cust_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.bill
    ADD CONSTRAINT bill_cust_id_fkey FOREIGN KEY (cust_id) REFERENCES public.customer_details(cust_id);


--
-- Name: cash cash_cust_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cash
    ADD CONSTRAINT cash_cust_id_fkey FOREIGN KEY (cust_id) REFERENCES public.customer_details(cust_id);


--
-- Name: journal journal_cust_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.journal
    ADD CONSTRAINT journal_cust_id_fkey FOREIGN KEY (cust_id) REFERENCES public.customer_details(cust_id);


--
-- Name: remarks remarks_cust_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.remarks
    ADD CONSTRAINT remarks_cust_id_fkey FOREIGN KEY (cust_id) REFERENCES public.customer_details(cust_id);


--
-- Name: stock stock_cust_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.stock
    ADD CONSTRAINT stock_cust_id_fkey FOREIGN KEY (cust_id) REFERENCES public.customer_details(cust_id);


--
-- PostgreSQL database dump complete
--

