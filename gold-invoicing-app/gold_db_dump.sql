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

--
-- Name: delete_cash_entry(integer, text, boolean); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.delete_cash_entry(p_id integer, p_gstin text, p_is_debit boolean) RETURNS void
    LANGUAGE plpgsql
    AS $$

DECLARE

    deleted_amount NUMERIC;

    is_bank_val BOOLEAN;

BEGIN

    SELECT amount, bank INTO deleted_amount, is_bank_val FROM cash WHERE id = p_id;



    DELETE FROM cash WHERE id = p_id;



    PERFORM log_journal_entry(

        p_gstin := p_gstin,

        p_entry_type := 'cash_delete',

        p_is_debit := p_is_debit,

        p_amount := deleted_amount,

        p_linked_row_id := p_id::TEXT,

        p_is_bank := is_bank_val

    );

END;

$$;


ALTER FUNCTION public.delete_cash_entry(p_id integer, p_gstin text, p_is_debit boolean) OWNER TO postgres;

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
    -- If GSTIN provided, use it directly
    IF p_gstin IS NOT NULL AND TRIM(p_gstin) != '' THEN
        RETURN TRIM(p_gstin);
    END IF;

    -- Strip name to uppercase alphanumeric only
    v_base := REGEXP_REPLACE(UPPER(TRIM(p_name)), '[^A-Z0-9]', '', 'g');

    -- Count existing walk-in customers sharing this base name
    SELECT COUNT(*) + 1 INTO v_count
    FROM customer_details
    WHERE REGEXP_REPLACE(UPPER(TRIM(name)), '[^A-Z0-9]', '', 'g') = v_base
      AND (gstin IS NULL OR TRIM(gstin) = '');

    RETURN v_base || '-' || v_count::TEXT;
END;
$$;


ALTER FUNCTION public.generate_cust_id(p_name character varying, p_gstin character varying) OWNER TO postgres;

--
-- Name: log_journal_entry(text, text, boolean, numeric, text, date, text, boolean); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.log_journal_entry(p_gstin text, p_entry_type text, p_is_debit boolean, p_amount numeric DEFAULT NULL::numeric, p_remark_id text DEFAULT NULL::text, p_dated date DEFAULT CURRENT_DATE, p_linked_row_id text DEFAULT NULL::text, p_is_bank boolean DEFAULT false) RETURNS void
    LANGUAGE plpgsql
    AS $$

DECLARE

    actual_amount NUMERIC;

BEGIN

    -- If amount is not provided, try fetching from related table

    IF p_amount IS NULL THEN

        CASE p_entry_type

            WHEN 'cash' THEN

                SELECT amount INTO actual_amount FROM cash WHERE id = p_linked_row_id::INT;

            WHEN 'stock' THEN

                SELECT weight INTO actual_amount FROM stock WHERE id = p_linked_row_id::INT;

            WHEN 'gold' THEN

                SELECT weight INTO actual_amount FROM gold WHERE id = p_linked_row_id::INT;

            WHEN 'bill' THEN

                SELECT weight * rate INTO actual_amount FROM bill WHERE id = p_linked_row_id::INT;

            ELSE

                RAISE EXCEPTION 'Unknown entry_type or amount missing';

        END CASE;

    ELSE

        actual_amount := p_amount;

    END IF;



    -- Insert into journal_entry

    INSERT INTO journal_entry (

        gstin, entry_type, amount, remark_id, dated, linked_row_id, is_bank, is_debit

    )

    VALUES (

        p_gstin, p_entry_type, actual_amount, p_remark_id, p_dated, p_linked_row_id, p_is_bank, p_is_debit

    );

END;

$$;


ALTER FUNCTION public.log_journal_entry(p_gstin text, p_entry_type text, p_is_debit boolean, p_amount numeric, p_remark_id text, p_dated date, p_linked_row_id text, p_is_bank boolean) OWNER TO postgres;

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
-- Name: unified_delete_journal_entry(character varying, integer, text); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.unified_delete_journal_entry(p_entry_type character varying, p_entry_id integer, p_remark_text text DEFAULT NULL::text) RETURNS TABLE(journal_ts timestamp without time zone, returned_entry_type character varying, returned_entry_id integer, returned_amount numeric, returned_remark_id integer, returned_is_debit boolean)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_amount NUMERIC;
    v_is_debit BOOLEAN;
    v_gstin VARCHAR;
    v_bank BOOLEAN;
    v_dated DATE;
BEGIN
    -- Normalize entry type
    p_entry_type := LOWER(TRIM(p_entry_type));

    -- Validation
    IF p_entry_type IS NULL OR p_entry_id IS NULL THEN
        RAISE EXCEPTION 'entry_type and entry_id are required';
    END IF;

    -- Fetch related data for journal logging before deletion
    CASE p_entry_type
        WHEN 'bill' THEN
            SELECT gstin, wt * rate, is_debit, bank, dated INTO v_gstin, v_amount, v_is_debit, v_bank, v_dated
            FROM bill WHERE id = p_entry_id;

            DELETE FROM bill WHERE id = p_entry_id;

        WHEN 'cash' THEN
            SELECT gstin, cash_amount, is_debit, bank, dated INTO v_gstin, v_amount, v_is_debit, v_bank, v_dated
            FROM cash WHERE id = p_entry_id;

            DELETE FROM cash WHERE id = p_entry_id;

        WHEN 'stock' THEN
            SELECT gstin, weight, is_debit, bank, dated INTO v_gstin, v_amount, v_is_debit, v_bank, v_dated
            FROM stock WHERE id = p_entry_id;

            DELETE FROM stock WHERE id = p_entry_id;

        WHEN 'gold' THEN
            SELECT gstin, weight, is_debit, is_bank, dated INTO v_gstin, v_amount, v_is_debit, v_bank, v_dated
            FROM gold WHERE id = p_entry_id;

            DELETE FROM gold WHERE id = p_entry_id;

        ELSE
            RAISE EXCEPTION 'Unsupported entry_type for deletion: %', p_entry_type;
    END CASE;

    -- Insert into journal for deletion logging
    INSERT INTO journal (
        gstin, entry_type, entry_id,
        amount, dated, bank, remark_id, is_debit
    ) VALUES (
        v_gstin, p_entry_type, p_entry_id,
        v_amount, v_dated, v_bank, NULL, v_is_debit
    )
    RETURNING id AS journal_ts, entry_type, entry_id, amount, remark_id, is_debit
    INTO journal_ts, returned_entry_type, returned_entry_id,
         returned_amount, returned_remark_id, returned_is_debit;

    RETURN NEXT;
END;
$$;


ALTER FUNCTION public.unified_delete_journal_entry(p_entry_type character varying, p_entry_id integer, p_remark_text text) OWNER TO postgres;

--
-- Name: unified_insert_journal_entry(character varying, character varying, boolean, date, boolean, text, text, text, numeric, numeric, numeric, numeric, numeric, numeric, numeric); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.unified_insert_journal_entry(p_entry_type character varying, p_cust_id character varying DEFAULT NULL::character varying, p_is_debit boolean DEFAULT NULL::boolean, p_dated date DEFAULT CURRENT_DATE, p_bank boolean DEFAULT false, p_remark_text text DEFAULT NULL::text, p_bill_no text DEFAULT NULL::text, p_purity text DEFAULT NULL::text, p_wt numeric DEFAULT NULL::numeric, p_rate numeric DEFAULT NULL::numeric, p_cgst numeric DEFAULT NULL::numeric, p_sgst numeric DEFAULT NULL::numeric, p_igst numeric DEFAULT NULL::numeric, p_weight numeric DEFAULT NULL::numeric, p_cash_amount numeric DEFAULT NULL::numeric) RETURNS TABLE(journal_ts timestamp without time zone, returned_entry_type character varying, returned_entry_id integer, returned_amount numeric, returned_remark_id integer, returned_is_debit boolean)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_entry_id  INT;
    v_amount    NUMERIC;
    v_remark    INT := NULL;
BEGIN
    -- Validate required parameters
    IF p_entry_type IS NULL OR TRIM(p_entry_type) = '' THEN
        RAISE EXCEPTION 'entry_type cannot be null or empty';
    END IF;

    IF p_is_debit IS NULL THEN
        RAISE EXCEPTION 'is_debit cannot be null';
    END IF;

    p_entry_type := LOWER(TRIM(p_entry_type));

    IF p_entry_type NOT IN ('bill', 'cash', 'stock', 'gold', 'remarks') THEN
        RAISE EXCEPTION 'Invalid p_entry_type: %', p_entry_type;
    END IF;

    -- Entry-type specific validation
    CASE p_entry_type
        WHEN 'bill' THEN
            IF p_bill_no IS NULL OR TRIM(p_bill_no) = '' THEN
                RAISE EXCEPTION 'bill_no is required for bill entries';
            END IF;
            IF p_wt IS NULL OR p_wt <= 0 THEN
                RAISE EXCEPTION 'weight (wt) must be positive for bill entries';
            END IF;
            IF p_rate IS NULL OR p_rate <= 0 THEN
                RAISE EXCEPTION 'rate must be positive for bill entries';
            END IF;
        WHEN 'cash' THEN
            IF p_cash_amount IS NULL OR p_cash_amount = 0 THEN
                RAISE EXCEPTION 'cash_amount is required and must be non-zero for cash entries';
            END IF;
        WHEN 'stock' THEN
            IF p_weight IS NULL OR p_weight <= 0 THEN
                RAISE EXCEPTION 'weight must be positive for stock entries';
            END IF;
        WHEN 'gold' THEN
            IF p_weight IS NULL OR p_weight <= 0 THEN
                RAISE EXCEPTION 'weight must be positive for gold entries';
            END IF;
        WHEN 'remarks' THEN
            IF p_remark_text IS NULL OR TRIM(p_remark_text) = '' THEN
                RAISE EXCEPTION 'remark_text is required for remarks entries';
            END IF;
    END CASE;

    -- Insert remark if provided
    IF p_remark_text IS NOT NULL AND TRIM(p_remark_text) != '' THEN
        INSERT INTO remarks (cust_id, remark)
        VALUES (p_cust_id, TRIM(p_remark_text))
        RETURNING remark_id INTO v_remark;
    END IF;

    -- Insert the main entry
    CASE p_entry_type
        WHEN 'bill' THEN
            INSERT INTO bill (bill_no, cust_id, purity, wt, rate, dated, bank, is_debit)
            VALUES (TRIM(p_bill_no), p_cust_id, p_purity, p_wt, p_rate, p_dated, p_bank, p_is_debit)
            RETURNING id INTO v_entry_id;
            v_amount := p_wt * p_rate;

        WHEN 'cash' THEN
            INSERT INTO cash (cust_id, amount, dated, bank, is_debit)
            VALUES (p_cust_id, p_cash_amount, p_dated, p_bank, p_is_debit)
            RETURNING id INTO v_entry_id;
            v_amount := p_cash_amount;

        WHEN 'stock' THEN
            INSERT INTO stock (cust_id, purity, weight, dated, bank, is_debit)
            VALUES (p_cust_id, p_purity, p_weight, p_dated, p_bank, p_is_debit)
            RETURNING id INTO v_entry_id;
            v_amount := p_weight;

        WHEN 'gold' THEN
            INSERT INTO gold (cust_id, purity, weight, dated, is_bank, is_debit)
            VALUES (p_cust_id, p_purity, p_weight, p_dated, p_bank, p_is_debit)
            RETURNING id INTO v_entry_id;
            v_amount := p_weight;

        WHEN 'remarks' THEN
            v_entry_id := v_remark;
            v_amount   := NULL;
    END CASE;

    IF v_entry_id IS NULL THEN
        RAISE EXCEPTION 'Failed to generate entry_id for % entry', p_entry_type;
    END IF;

    -- Insert into journal
    RETURN QUERY
    INSERT INTO journal (
        id, cust_id, entry_type, entry_id,
        amount, dated, bank, remark_id, is_debit
    )
    VALUES (
        NOW() + (random() * interval '1 millisecond'),
        p_cust_id, p_entry_type, v_entry_id,
        v_amount, p_dated, p_bank, v_remark, p_is_debit
    )
    RETURNING id, entry_type, entry_id, amount, remark_id, is_debit;

EXCEPTION
    WHEN OTHERS THEN
        RAISE EXCEPTION 'unified_insert_journal_entry failed: %', SQLERRM;
END;
$$;


ALTER FUNCTION public.unified_insert_journal_entry(p_entry_type character varying, p_cust_id character varying, p_is_debit boolean, p_dated date, p_bank boolean, p_remark_text text, p_bill_no text, p_purity text, p_wt numeric, p_rate numeric, p_cgst numeric, p_sgst numeric, p_igst numeric, p_weight numeric, p_cash_amount numeric) OWNER TO postgres;

--
-- Name: unified_update_journal_entry(character varying, integer, boolean, date, boolean, text, text, text, numeric, numeric, numeric, numeric, numeric, numeric, numeric, character varying); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.unified_update_journal_entry(p_entry_type character varying, p_entry_id integer, p_is_debit boolean DEFAULT NULL::boolean, p_dated date DEFAULT NULL::date, p_bank boolean DEFAULT NULL::boolean, p_remark_text text DEFAULT NULL::text, p_bill_no text DEFAULT NULL::text, p_purity text DEFAULT NULL::text, p_wt numeric DEFAULT NULL::numeric, p_rate numeric DEFAULT NULL::numeric, p_cgst numeric DEFAULT NULL::numeric, p_sgst numeric DEFAULT NULL::numeric, p_igst numeric DEFAULT NULL::numeric, p_weight numeric DEFAULT NULL::numeric, p_cash_amount numeric DEFAULT NULL::numeric, p_cust_id character varying DEFAULT NULL::character varying) RETURNS TABLE(journal_ts timestamp without time zone, returned_entry_type character varying, returned_entry_id integer, returned_amount numeric, returned_remark_id integer, returned_is_debit boolean)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_amount            NUMERIC;
    v_remark_id         INTEGER;
    v_bill_wt           NUMERIC;
    v_bill_rate         NUMERIC;
    v_existing_cust_id  VARCHAR;
    v_existing_is_debit BOOLEAN;
    v_existing_dated    DATE;
    v_existing_bank     BOOLEAN;
BEGIN
    -- Normalize entry_type
    p_entry_type := LOWER(TRIM(p_entry_type));

    -- Validate minimum required
    IF p_entry_type IS NULL OR p_entry_id IS NULL THEN
        RAISE EXCEPTION 'entry_type and entry_id are required';
    END IF;

    -- Optional remark insert
    IF p_remark_text IS NOT NULL AND LENGTH(TRIM(p_remark_text)) > 0 THEN
        INSERT INTO remarks(cust_id, remark)
        VALUES (p_cust_id, p_remark_text)
        RETURNING remark_id INTO v_remark_id;
    END IF;

    -- Handle entry-specific update
    CASE p_entry_type
        WHEN 'bill' THEN
            SELECT cust_id, is_debit, dated, bank, wt, rate
            INTO v_existing_cust_id, v_existing_is_debit, v_existing_dated, v_existing_bank, v_bill_wt, v_bill_rate
            FROM bill WHERE id = p_entry_id;

            UPDATE bill
            SET bill_no = COALESCE(p_bill_no, bill_no),
                purity  = COALESCE(p_purity, purity),
                wt      = COALESCE(p_wt, wt),
                rate    = COALESCE(p_rate, rate),
                cgst    = COALESCE(p_cgst, cgst),
                sgst    = COALESCE(p_sgst, sgst),
                igst    = COALESCE(p_igst, igst),
                dated   = COALESCE(p_dated, dated),
                bank    = COALESCE(p_bank, bank)
            WHERE id = p_entry_id;

            v_amount := COALESCE(p_wt, v_bill_wt) * COALESCE(p_rate, v_bill_rate);

        WHEN 'cash' THEN
            SELECT cust_id, is_debit, dated, bank
            INTO v_existing_cust_id, v_existing_is_debit, v_existing_dated, v_existing_bank
            FROM cash WHERE id = p_entry_id;

            UPDATE cash
            SET amount = COALESCE(p_cash_amount, amount),
                dated  = COALESCE(p_dated, dated),
                bank   = COALESCE(p_bank, bank)
            WHERE id = p_entry_id;

            v_amount := COALESCE(p_cash_amount, 0);

        WHEN 'stock' THEN
            SELECT cust_id, is_debit, dated, bank
            INTO v_existing_cust_id, v_existing_is_debit, v_existing_dated, v_existing_bank
            FROM stock WHERE id = p_entry_id;

            UPDATE stock
            SET purity = COALESCE(p_purity, purity),
                weight = COALESCE(p_weight, weight),
                dated  = COALESCE(p_dated, dated),
                bank   = COALESCE(p_bank, bank)
            WHERE id = p_entry_id;

            v_amount := COALESCE(p_weight, 0);

        WHEN 'gold' THEN
            SELECT cust_id, is_debit, dated, is_bank
            INTO v_existing_cust_id, v_existing_is_debit, v_existing_dated, v_existing_bank
            FROM gold WHERE id = p_entry_id;

            UPDATE gold
            SET purity  = COALESCE(p_purity, purity),
                weight  = COALESCE(p_weight, weight),
                dated   = COALESCE(p_dated, dated),
                is_bank = COALESCE(p_bank, is_bank)
            WHERE id = p_entry_id;

            v_amount := COALESCE(p_weight, 0);

        WHEN 'remarks' THEN
            RAISE EXCEPTION 'remarks entries are immutable and cannot be updated';

        ELSE
            RAISE EXCEPTION 'Unsupported entry_type: %', p_entry_type;
    END CASE;

    -- Final fallback for values not passed in
    p_is_debit := COALESCE(p_is_debit, v_existing_is_debit);
    p_cust_id  := COALESCE(p_cust_id,  v_existing_cust_id);
    p_dated    := COALESCE(p_dated,    v_existing_dated);
    p_bank     := COALESCE(p_bank,     v_existing_bank);

    -- Journal insert
    INSERT INTO journal (
        cust_id, entry_type, entry_id,
        amount, dated, bank, remark_id, is_debit
    )
    VALUES (
        p_cust_id, p_entry_type, p_entry_id,
        v_amount, p_dated, p_bank, v_remark_id, p_is_debit
    )
    RETURNING id AS journal_ts, entry_type, entry_id, amount, remark_id, is_debit
    INTO journal_ts, returned_entry_type, returned_entry_id,
         returned_amount, returned_remark_id, returned_is_debit;

    RETURN NEXT;
END;
$$;


ALTER FUNCTION public.unified_update_journal_entry(p_entry_type character varying, p_entry_id integer, p_is_debit boolean, p_dated date, p_bank boolean, p_remark_text text, p_bill_no text, p_purity text, p_wt numeric, p_rate numeric, p_cgst numeric, p_sgst numeric, p_igst numeric, p_weight numeric, p_cash_amount numeric, p_cust_id character varying) OWNER TO postgres;

--
-- Name: update_bill_credit_summary(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.update_bill_credit_summary() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    current_weight NUMERIC(10,3);
    current_rate NUMERIC(10,2);
    new_total_weight NUMERIC(10,3);
    new_avg_rate NUMERIC(10,2);
BEGIN
    -- Skip if missing weight or rate
    IF NEW.wt IS NULL OR NEW.rate IS NULL THEN
        RETURN NEW;
    END IF;

    -- Check if summary entry exists for purity + bank
    SELECT total_weight, average_rate
    INTO current_weight, current_rate
    FROM bill_credit_summary
    WHERE purity = NEW.purity AND bank = NEW.bank;

    -- CREDIT BILL
    IF NEW.is_debit = FALSE THEN
        IF FOUND THEN
            -- Update summary
            new_total_weight := current_weight + NEW.wt;
            new_avg_rate := 
                CASE 
                    WHEN new_total_weight = 0 THEN NEW.rate
                    ELSE ((current_weight * current_rate) + (NEW.wt * NEW.rate)) / new_total_weight
                END;

            UPDATE bill_credit_summary
            SET
                total_weight = new_total_weight,
                average_rate = new_avg_rate,
                last_updated = NEW.dated
            WHERE purity = NEW.purity AND bank = NEW.bank;

        ELSE
            -- Insert new summary
            INSERT INTO bill_credit_summary (
                purity, bank, total_weight, average_rate, last_updated
            ) VALUES (
                NEW.purity, NEW.bank, NEW.wt, NEW.rate, NEW.dated
            );
        END IF;

    -- DEBIT BILL
    ELSE
        IF FOUND THEN
            new_total_weight := current_weight - NEW.wt;
            IF new_total_weight < 0 THEN
                new_total_weight := 0;
            END IF;

            UPDATE bill_credit_summary
            SET
                total_weight = new_total_weight,
                last_updated = NEW.dated
            WHERE purity = NEW.purity AND bank = NEW.bank;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;


ALTER FUNCTION public.update_bill_credit_summary() OWNER TO postgres;

--
-- Name: update_cash_entry(integer, numeric, boolean, text, boolean); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.update_cash_entry(p_id integer, p_amount numeric, p_is_bank boolean, p_gstin text, p_is_debit boolean) RETURNS void
    LANGUAGE plpgsql
    AS $$

BEGIN

    UPDATE cash

    SET amount = p_amount, bank = p_is_bank, is_debit = p_is_debit

    WHERE id = p_id;



    PERFORM log_journal_entry(

        p_gstin := p_gstin,

        p_entry_type := 'cash',

        p_is_debit := p_is_debit,

        p_amount := p_amount,

        p_linked_row_id := p_id::TEXT,

        p_is_bank := p_is_bank

    );

END;

$$;


ALTER FUNCTION public.update_cash_entry(p_id integer, p_amount numeric, p_is_bank boolean, p_gstin text, p_is_debit boolean) OWNER TO postgres;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: bill; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.bill (
    id integer NOT NULL,
    bill_no character varying(20) NOT NULL,
    gstin character varying(15),
    purity character varying(10) NOT NULL,
    wt numeric(10,3) NOT NULL,
    rate numeric(10,2) NOT NULL,
    cgst_rate numeric(5,2) DEFAULT 0,
    sgst_rate numeric(5,2) DEFAULT 0,
    igst_rate numeric(5,2) DEFAULT 0,
    dated date DEFAULT CURRENT_DATE,
    bank boolean DEFAULT false,
    cgst numeric DEFAULT 0,
    sgst numeric DEFAULT 0,
    igst numeric DEFAULT 0,
    is_debit boolean,
    cust_id character varying(50)
);


ALTER TABLE public.bill OWNER TO postgres;

--
-- Name: bill_credit_summary; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.bill_credit_summary (
    id integer NOT NULL,
    purity character varying(10) NOT NULL,
    bank boolean NOT NULL,
    total_weight numeric(10,3) DEFAULT 0,
    average_rate numeric(10,2) DEFAULT 0,
    last_updated date DEFAULT CURRENT_DATE
);


ALTER TABLE public.bill_credit_summary OWNER TO postgres;

--
-- Name: bill_credit_summary_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.bill_credit_summary_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE public.bill_credit_summary_id_seq OWNER TO postgres;

--
-- Name: bill_credit_summary_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.bill_credit_summary_id_seq OWNED BY public.bill_credit_summary.id;


--
-- Name: bill_details; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.bill_details (
    id integer NOT NULL,
    bill_no character varying(20) NOT NULL,
    dated date DEFAULT CURRENT_DATE,
    description text,
    hsn_sac character varying(20),
    purity character varying(20),
    weight numeric(10,3) DEFAULT 0,
    rate numeric(10,2) DEFAULT 0,
    amount numeric(12,2) DEFAULT 0,
    cgst_rate numeric(5,2) DEFAULT 0,
    sgst_rate numeric(5,2) DEFAULT 0,
    igst_rate numeric(5,2) DEFAULT 0,
    cgst_amount numeric(10,2) DEFAULT 0,
    sgst_amount numeric(10,2) DEFAULT 0,
    igst_amount numeric(10,2) DEFAULT 0,
    grand_total numeric(12,2) DEFAULT 0,
    hallmarking numeric(10,2) DEFAULT 0,
    is_debit boolean DEFAULT true,
    bank boolean DEFAULT false,
    created_at timestamp without time zone DEFAULT now(),
    cust_id character varying(50),
    customer_name character varying(255)
);


ALTER TABLE public.bill_details OWNER TO postgres;

--
-- Name: bill_details_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.bill_details_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE public.bill_details_id_seq OWNER TO postgres;

--
-- Name: bill_details_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.bill_details_id_seq OWNED BY public.bill_details.id;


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
    gstin character varying(15),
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
    gstin character varying(15),
    name character varying(100) NOT NULL,
    address text,
    phone character varying(15) DEFAULT NULL::character varying,
    email character varying(100) DEFAULT NULL::character varying,
    id integer NOT NULL,
    cust_id character varying(50) NOT NULL
);


ALTER TABLE public.customer_details OWNER TO postgres;

--
-- Name: customer_details_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.customer_details_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE public.customer_details_id_seq OWNER TO postgres;

--
-- Name: customer_details_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.customer_details_id_seq OWNED BY public.customer_details.id;


--
-- Name: gold; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.gold (
    id integer NOT NULL,
    dated date DEFAULT CURRENT_DATE NOT NULL,
    gstin text,
    purity text NOT NULL,
    weight numeric DEFAULT 0,
    is_bank boolean DEFAULT false,
    is_debit boolean,
    cust_id character varying(50)
);


ALTER TABLE public.gold OWNER TO postgres;

--
-- Name: gold_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.gold_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER TABLE public.gold_id_seq OWNER TO postgres;

--
-- Name: gold_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.gold_id_seq OWNED BY public.gold.id;


--
-- Name: journal; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.journal (
    id timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    gstin character varying(15),
    entry_type character varying(20) NOT NULL,
    amount numeric(12,2) DEFAULT 0,
    remark_id integer,
    dated date DEFAULT CURRENT_DATE,
    bank boolean DEFAULT false,
    entry_id integer,
    is_debit boolean,
    cust_id character varying(50),
    CONSTRAINT journal_entry_type_check CHECK (((entry_type)::text = ANY (ARRAY[('stock'::character varying)::text, ('gold'::character varying)::text, ('bill'::character varying)::text, ('remarks'::character varying)::text, ('cash'::character varying)::text])))
);


ALTER TABLE public.journal OWNER TO postgres;

--
-- Name: journal_entry; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.journal_entry (
    id timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    gstin text,
    entry_type text NOT NULL,
    amount numeric,
    remark_id text,
    dated date,
    linked_row_id text,
    is_bank boolean DEFAULT false,
    is_debit boolean
);


ALTER TABLE public.journal_entry OWNER TO postgres;

--
-- Name: remarks; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.remarks (
    remark_id integer NOT NULL,
    gstin character varying(15),
    remark text NOT NULL,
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
    dated date DEFAULT CURRENT_DATE,
    gstin character varying(15),
    purity character varying(10) DEFAULT '75ct'::character varying NOT NULL,
    weight numeric(10,3) DEFAULT 0 NOT NULL,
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
-- Name: bill id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.bill ALTER COLUMN id SET DEFAULT nextval('public.bill_id_seq'::regclass);


--
-- Name: bill_credit_summary id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.bill_credit_summary ALTER COLUMN id SET DEFAULT nextval('public.bill_credit_summary_id_seq'::regclass);


--
-- Name: bill_details id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.bill_details ALTER COLUMN id SET DEFAULT nextval('public.bill_details_id_seq'::regclass);


--
-- Name: cash id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cash ALTER COLUMN id SET DEFAULT nextval('public.cash_id_seq'::regclass);


--
-- Name: customer_details id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.customer_details ALTER COLUMN id SET DEFAULT nextval('public.customer_details_id_seq'::regclass);


--
-- Name: gold id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.gold ALTER COLUMN id SET DEFAULT nextval('public.gold_id_seq'::regclass);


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

COPY public.bill (id, bill_no, gstin, purity, wt, rate, cgst_rate, sgst_rate, igst_rate, dated, bank, cgst, sgst, igst, is_debit, cust_id) FROM stdin;
39	RJ/TEST/001	\N	22 CT	5.500	6662.59	0.00	0.00	0.00	2026-02-23	f	536.25	536.25	0.0	t	\N
41	RJ/25-26/001	\N	18 CT	1.000	12.00	0.00	0.00	0.00	2026-02-22	f	0.18	0.18	0.0	t	\N
40	RJ/25-26/001	27ABCDE1234F1Z5	18 CT	1.000	33.00	0.00	0.00	0.00	2026-02-22	f	0.48	0.48	0.0	t	27ABCDE1234F1Z5
32	BILL-103	27ABCDE1234F1Z5	18CT	20.000	6900.00	0.00	0.00	0.00	2025-11-01	f	0	0	0	t	27ABCDE1234F1Z5
31	BILL-103	27ABCDE1234F1Z5	24K	20.000	6900.00	0.00	0.00	0.00	2025-11-01	f	0	0	0	t	27ABCDE1234F1Z5
34	BILL-0002	09CKHPS4880H1ZJ	22CT HUID	5.250	6150.00	0.00	0.00	0.00	2026-01-05	t	0	0	0	t	09CKHPS4880H1ZJ
33	BILL-0002	09CKHPS4880H1ZJ	22CT HUID	5.250	6150.00	0.00	0.00	0.00	2026-01-05	t	0	0	0	f	09CKHPS4880H1ZJ
29	0	09CKHPS4880H1ZJ	22CT	38.360	6600.00	0.00	0.00	0.00	2025-04-01	t	0	0	0	f	09CKHPS4880H1ZJ
28	0	09CKHPS4880H1ZJ	18CT HUID	223.970	6383.00	0.00	0.00	0.00	2025-04-01	t	0	0	0	f	09CKHPS4880H1ZJ
27	0	09CKHPS4880H1ZJ	18CT	201.410	6383.00	0.00	0.00	0.00	2025-04-01	t	0	0	0	f	09CKHPS4880H1ZJ
37	177397 /25-26	CASH	18CT	201.410	7200.00	0.00	0.00	0.00	2026-01-05	f	0	0	0	t	CASH
36	0	CASH	18CT	201.410	5000.00	0.00	0.00	0.00	2026-01-05	t	0	0	0	t	CASH
35	0	CASH	18CT	201.410	4000.00	0.00	0.00	0.00	2026-01-05	t	0	0	0	f	CASH
30	1/25-26	CASH	18 CT	5.300	6940.00	0.00	0.00	0.00	2025-04-07	f	0	0	0	t	CASH
42	RJ/25-26/001	\N	18 CT	1.000	133.00	0.00	0.00	0.00	2026-02-23	f	1.94	1.94	0.0	t	\N
43	RJ/25-26/002	\N	18 CT	1.000	1144.00	0.00	0.00	0.00	2026-02-23	f	16.66	16.66	0.0	t	\N
44	RJ/25-26/SMOKETEST	\N	22K	5.000	7210.00	0.00	0.00	0.00	2026-02-23	f	525.0	525.0	0.0	t	\N
45	RJ/25-26/SMOKETEST2	\N	22K	5.000	7210.00	0.00	0.00	0.00	2026-02-23	f	525.0	525.0	0.0	t	\N
46	RJ/25-26/001	\N	18 CT	11.000	114.36	0.00	0.00	0.00	2026-02-23	f	18.32	18.32	0.0	t	\N
47	RJ/25-26/002	\N	18 CT	1.000	114.00	0.00	0.00	0.00	2026-02-23	f	1.67	1.67	0.0	t	\N
48	RJ/25-26/003	\N	18 CT	1222.000	124.63	0.00	0.00	0.00	2026-02-23	f	2217.93	2217.93	0.0	t	09AAIFM8172BIZ7
49	RJ/25-26/004	\N	18 CT	11.000	11.36	0.00	0.00	0.00	2026-02-23	f	1.81	1.81	0.0	t	\N
50	RJ/25-26/004	\N	18 CT	11.000	11.36	0.00	0.00	0.00	2026-02-23	f	1.81	1.81	0.0	t	\N
51	RJ/25-26/005	\N	18 CT	11.000	1144.36	0.00	0.00	0.00	2026-02-23	f	183.31	183.31	0.0	t	\N
52	RJ/25-26/005	\N	18 CT	11.000	11557.64	0.00	0.00	0.00	2026-02-23	f	1851.46	1851.46	0.0	t	\N
53	RJ/25-26/006	\N	18 CT	1.000	343.00	0.00	0.00	0.00	2026-02-23	f	5.0	5.0	0.0	t	\N
54	RJ/25-26/007	\N	18 CT	123.000	126.69	0.00	0.00	0.00	2026-02-23	f	226.94	226.94	0.0	t	\N
55	RJ/25-26/008	\N	18 CT	111.000	114.33	0.00	0.00	0.00	2026-02-23	f	184.81	184.81	0.0	t	QQQQQQ
56	RJ/25-26/009	\N	18 CT	11.000	45.36	0.00	0.00	0.00	2026-02-24	f	7.26	7.26	0.0	t	\N
57	RJ/25-26/050	\N	22K	20.750	6434.07	0.00	0.00	0.00	2026-02-26	f	1955.63	1955.63	0.0	t	\N
\.


--
-- Data for Name: bill_credit_summary; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.bill_credit_summary (id, purity, bank, total_weight, average_rate, last_updated) FROM stdin;
12	18CT HUID	t	223.970	6383.00	2025-04-01
13	22CT	t	38.360	6600.00	2025-04-01
14	22CT HUID	t	0.000	6150.00	2026-01-05
11	18CT	t	201.410	5191.50	2026-01-05
17	18CT	f	0.000	0.00	2026-01-05
15	99.5	t	0.000	0.00	2026-01-05
16	99.99	t	0.000	0.00	2026-01-05
18	18CT HUID	f	0.000	0.00	2026-01-05
19	22CT	f	0.000	0.00	2026-01-05
20	22CT HUID	f	0.000	0.00	2026-01-05
21	99.5	f	0.000	0.00	2026-01-05
22	99.99	f	0.000	0.00	2026-01-05
\.


--
-- Data for Name: bill_details; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.bill_details (id, bill_no, dated, description, hsn_sac, purity, weight, rate, amount, cgst_rate, sgst_rate, igst_rate, cgst_amount, sgst_amount, igst_amount, grand_total, hallmarking, is_debit, bank, created_at, cust_id, customer_name) FROM stdin;
1	RJ/TEST/001	2026-02-23	Test Ring	711319	22 CT	5.500	6500.00	35750.00	0.00	0.00	0.00	536.25	536.25	0.00	36644.25	45.00	t	f	2026-02-22 20:22:46.795365	\N	\N
2	RJ/25-26/001	2026-02-22	Imitation Jewellery / 	711790	18 CT	1.000	32.00	32.00	0.00	0.00	0.00	0.48	0.48	0.00	33.00	0.00	t	f	2026-02-22 20:25:18.866733	27ABCDE1234F1Z5	\N
3	RJ/25-26/001	2026-02-22	Imitation Jewellery / 	711790	18 CT	1.000	12.00	12.00	0.00	0.00	0.00	0.18	0.18	0.00	12.00	0.00	t	f	2026-02-22 20:25:48.621218	27ABCDE1234F1Z5	\N
4	RJ/25-26/001	2026-02-23	Imitation Jewellery / 	711790	18 CT	1.000	129.00	129.00	0.00	0.00	0.00	1.94	1.94	0.00	133.00	0.00	t	f	2026-02-23 16:33:17.111978	\N	\N
5	RJ/25-26/002	2026-02-23	Imitation Jewellery / 	711790	18 CT	1.000	1111.00	1111.00	0.00	0.00	0.00	16.66	16.66	0.00	1144.00	0.00	t	f	2026-02-23 16:39:20.058509	\N	\N
6	RJ/25-26/SMOKETEST	2026-02-23	Gold Ring	7113	22K	5.000	7000.00	35000.00	0.00	0.00	0.00	525.00	525.00	0.00	36050.00	0.00	t	f	2026-02-23 16:44:08.444881	\N	\N
7	RJ/25-26/SMOKETEST2	2026-02-23	Gold Ring	7113	22K	5.000	7000.00	35000.00	0.00	0.00	0.00	525.00	525.00	0.00	36050.00	0.00	t	f	2026-02-23 16:44:40.636776	\N	ram
8	RJ/25-26/001	2026-02-23	Imitation Jewellery / 	711790	18 CT	11.000	111.00	1221.00	0.00	0.00	0.00	18.32	18.32	0.00	1258.00	0.00	t	f	2026-02-23 16:45:47.061901	\N	Ramesh
9	RJ/25-26/002	2026-02-23	Imitation Jewellery / 	711790	18 CT	1.000	11.00	111.00	0.00	0.00	0.00	1.67	1.67	0.00	114.00	0.00	t	f	2026-02-23 16:46:59.163453	\N	Ram
10	RJ/25-26/003	2026-02-23	Imitation Jewellery / 	711790	18 CT	1222.000	121.00	147862.00	0.00	0.00	0.00	2217.93	2217.93	0.00	152298.00	0.00	t	f	2026-02-23 16:50:58.844591	09AAIFM8172BIZ7	SILVER PALACE
11	RJ/25-26/004	2026-02-23	Imitation Jewellery / 	711790	18 CT	11.000	11.00	121.00	0.00	0.00	0.00	1.81	1.81	0.00	125.00	0.00	t	f	2026-02-23 16:57:22.089399	\N	Ramesh
12	RJ/25-26/004	2026-02-23	Imitation Jewellery / 	711790	18 CT	11.000	11.00	121.00	0.00	0.00	0.00	1.81	1.81	0.00	125.00	0.00	t	f	2026-02-23 17:02:28.180815	\N	Ramesh
13	RJ/25-26/005	2026-02-23	Imitation Jewellery / 	711790	18 CT	11.000	1111.00	12221.00	0.00	0.00	0.00	183.31	183.31	0.00	12588.00	0.00	t	f	2026-02-23 17:03:32.376885	\N	afasd
14	RJ/25-26/005	2026-02-23	Imitation Jewellery / 	711790	18 CT	11.000	11221.00	123431.00	0.00	0.00	0.00	1851.46	1851.46	0.00	127134.00	0.00	t	f	2026-02-23 17:07:35.968184	\N	afasd
15	RJ/25-26/006	2026-02-23	Imitation Jewellery / 	711790	18 CT	1.000	333.00	333.00	0.00	0.00	0.00	5.00	5.00	0.00	343.00	0.00	t	f	2026-02-23 17:09:04.805011	\N	asdf
16	RJ/25-26/007	2026-02-23	Imitation Jewellery / 	711790	18 CT	123.000	123.00	15129.00	0.00	0.00	0.00	226.94	226.94	0.00	15583.00	0.00	t	f	2026-02-23 17:09:48.636133	\N	Varna
17	RJ/25-26/008	2026-02-23	Imitation Jewellery / 	711790	18 CT	111.000	111.00	12321.00	0.00	0.00	0.00	184.81	184.81	0.00	12691.00	0.00	t	f	2026-02-23 17:29:29.83679	QQQQQQ	q
18	RJ/25-26/009	2026-02-24	Imitation Jewellery / 	711790	18 CT	11.000	44.00	484.00	0.00	0.00	0.00	7.26	7.26	0.00	499.00	0.00	t	f	2026-02-24 07:33:48.59366	\N	Manjeet
19	RJ/25-26/050	2026-02-26	Imitation Jewellery / Gold Necklace	711790	22K	12.500	6800.00	85000.00	0.00	0.00	0.00	1955.63	1955.63	0.00	133507.00	0.00	t	f	2026-02-25 21:29:51.606795	\N	Priya Sharma
20	RJ/25-26/050	2026-02-26	Imitation Jewellery / Gold Bangles	711790	18K	8.250	5500.00	45375.00	0.00	0.00	0.00	1955.63	1955.63	0.00	133507.00	0.00	t	f	2026-02-25 21:29:51.606795	\N	Priya Sharma
\.


--
-- Data for Name: cash; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.cash (id, dated, gstin, amount, bank, is_debit, cust_id) FROM stdin;
55	2026-02-22	09AAIFM8172BIZ7	121211.00	t	f	09AAIFM8172BIZ7
54	2026-02-19	09AAIFM8172BIZ7	12312312.00	t	f	09AAIFM8172BIZ7
50	2026-02-18	09AAIFM8172BIZ7	100000.00	t	f	09AAIFM8172BIZ7
53	2026-02-18	09BGTPS0669H1ZM	1101011.00	t	f	09BGTPS0669H1ZM
52	2026-02-18	09BGTPS0669H1ZM	232322.00	t	f	09BGTPS0669H1ZM
51	2026-02-18	09BGTPS0669H1ZM	10000.00	t	f	09BGTPS0669H1ZM
59	2026-02-23	\N	100000.00	t	f	09AASFR9064P1ZY
\.


--
-- Data for Name: customer_details; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.customer_details (gstin, name, address, phone, email, id, cust_id) FROM stdin;
27ABCDE1234F1Z5	Test Party	\N	\N	\N	1	27ABCDE1234F1Z5
09AAIFM8172BIZ7	SILVER PALACE	1322/1 Katra, Prayagraj, 211002, UTTAR PRADESH CODE - 09	9415214019	\N	2	09AAIFM8172BIZ7
09AASFR9064P1ZY	RAJVANSH JEWELLERS	1/27, M.G. Marg, CivilLines, Prayagraj 211001, UTTAR PRADESH CODE - 09	+91-5322400567	\N	3	09AASFR9064P1ZY
09BGTPS0669H1ZM	SHRI BALAJI ABHUSHAN KENDRA	49, BHS,, Allahpur, Prayagraj 211006, UTTAR PRADESH CODE - 09	9935411501	\N	4	09BGTPS0669H1ZM
09AHUPV7462L2Z2	NEW MAHALAKSHMI JEWELLERS	686/404, Muir Road, Rajapur, Prayagraj 211002, UTTAR PRADESH CODE - 09	+91-9335615296	\N	5	09AHUPV7462L2Z2
09AGPPG6282K1ZR	SUMAN ORNAMENTS	107, Meerganj,, Chowk, Prayagraj 211003, UTTAR PRADESH CODE - 09	+91-8004830013	\N	6	09AGPPG6282K1ZR
09AJZPV5839J2ZV	SHREE MAHALAKSHMI JEWELLERS	46/4, Muir Road, Rajapur, Prayagraj 211001, UTTAR PRADESH CODE - 09	+91-9335120070	\N	7	09AJZPV5839J2ZV
09BEQPS2213J1Z4	SHRI BALAJI ALANKAR MANDIR	Chote Lal Market, Nyay Nagar Gate, Jhusi, Prayagraj 211019, UTTAR PRADESH CODE - 09	9935456001	\N	8	09BEQPS2213J1Z4
09ADWPG6351K1ZW	SUNIL JEWELLERS	B13, Azad Market, Teliarganj, Prayagraj 211002, UTTAR PRADESH CODE - 09	9935356384	\N	9	09ADWPG6351K1ZW
09AERPM9272P1Z9	KASHI ORNAMENTS	141B/33A/3, M.G.Marg,, Civil Lines, Prayagraj 211001, UTTAR PRADESH CODE - 09	9453228779	\N	10	09AERPM9272P1Z9
09AJKPM0531B1ZM	MAA LALITA JEWELLERS	275/257, MEERAPUR, MEERAPUR, Prayagraj 211003, UTTAR PRADESH CODE - 09	9838118071	\N	11	09AJKPM0531B1ZM
09CKHPS4880H1ZJ	MDKJ JEWELLERS	442, Badshahi Mandi, Prayagraj, Chowk, Prayagraj 211003, UTTAR PRADESH CODE - 09	9415020419	\N	12	09CKHPS4880H1ZJ
09FYGPS8882F1ZJ	MANU JEWELLERS	51E/12, Alopibagh, Prayagraj 211006, UTTAR PRADESH CODE - 09	9390608725	\N	13	09FYGPS8882F1ZJ
GSTIN001	dummy_customer	\N	9876543210	amitjewels@example.com	14	GSTIN001
GSTIN002	dummy_customer	\N	9123456780	sharmatraders@example.com	15	GSTIN002
GSTIN003	dummy_customer	\N	9988776655	lakshmimetals@example.com	16	GSTIN003
GSTIN004	dummy_customer	\N	8877665544	kohinoorgold@example.com	17	GSTIN004
GSTIN005	dummy_customer	\N	9001122334	ridhisidhi@example.com	18	GSTIN005
GSTIN006	dummy_customer	\N	9887766554	sonachandi@example.com	19	GSTIN006
GSTIN007	dummy_customer	\N	9663344552	ganeshandsons@example.com	20	GSTIN007
GSTIN008	dummy_customer	\N	9111222333	rajgoldsmiths@example.com	21	GSTIN008
GSTIN009	dummy_customer	\N	9334455667	mahalaxmistores@example.com	22	GSTIN009
GSTIN010	dummy_customer	\N	9556677880	zaveribazaar@example.com	23	GSTIN010
XXXXXX	xxx	x			24	XXXXXX
27AKIPT3327P1ZG	Gayatri Jewellers and Bullion	1st Floor, Building No. 294, A-22, Govind Wadi, Swadeshi Market, Kalbadevi Road, Mumbai - 400002			25	27AKIPT3327P1ZG
OLDBAL	Old Balance				26	OLDBAL
CASH	CASH				27	CASH
QQQQQQ	q	q	q	q@i.com	28	QQQQQQ
\.


--
-- Data for Name: gold; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.gold (id, dated, gstin, purity, weight, is_bank, is_debit, cust_id) FROM stdin;
12	2025-12-06	27ABCDE1234F1Z5	22K	40	t	f	27ABCDE1234F1Z5
11	2025-12-05	27ABCDE1234F1Z5	24K	200	f	t	27ABCDE1234F1Z5
10	2025-12-02	09CKHPS4880H1ZJ	22K	25	t	f	09CKHPS4880H1ZJ
9	2025-12-01	09CKHPS4880H1ZJ	24K	100	f	t	09CKHPS4880H1ZJ
\.


--
-- Data for Name: journal; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.journal (id, gstin, entry_type, amount, remark_id, dated, bank, entry_id, is_debit, cust_id) FROM stdin;
2026-02-22 20:22:46.795365	\N	bill	36644.25	\N	2026-02-23	f	39	t	\N
2026-02-22 20:25:48.621218	\N	bill	12.00	\N	2026-02-22	f	41	t	\N
2026-02-22 20:25:18.866733	27ABCDE1234F1Z5	bill	33.00	\N	2026-02-22	f	40	t	27ABCDE1234F1Z5
2026-01-05 15:09:38.81926	27ABCDE1234F1Z5	bill	138000.00	167	2025-11-01	f	32	t	27ABCDE1234F1Z5
2026-01-05 15:09:00.710112	27ABCDE1234F1Z5	bill	138000.00	166	2025-11-01	f	31	t	27ABCDE1234F1Z5
2026-02-22 19:58:58.490632	09AAIFM8172BIZ7	cash	121211.00	\N	2026-02-22	t	55	f	09AAIFM8172BIZ7
2026-02-19 09:37:10.38211	09AAIFM8172BIZ7	cash	12312312.00	\N	2026-02-19	t	54	f	09AAIFM8172BIZ7
2026-02-18 15:30:39.13324	09AAIFM8172BIZ7	cash	100000.00	\N	2026-02-18	t	50	f	09AAIFM8172BIZ7
2026-02-18 20:55:11.369683	09BGTPS0669H1ZM	cash	1101011.00	\N	2026-02-18	t	53	f	09BGTPS0669H1ZM
2026-02-18 19:11:22.693383	09BGTPS0669H1ZM	cash	232322.00	\N	2026-02-18	t	52	f	09BGTPS0669H1ZM
2026-02-18 15:46:19.427193	09BGTPS0669H1ZM	cash	10000.00	\N	2026-02-18	t	51	f	09BGTPS0669H1ZM
2026-01-05 15:13:43.83065	09CKHPS4880H1ZJ	bill	32287.50	169	2026-01-05	t	34	t	09CKHPS4880H1ZJ
2026-01-05 15:13:08.039093	09CKHPS4880H1ZJ	bill	32287.50	168	2026-01-05	t	33	f	09CKHPS4880H1ZJ
2026-01-05 14:47:30.513525	09CKHPS4880H1ZJ	bill	253176.00	\N	2025-04-01	t	29	f	09CKHPS4880H1ZJ
2026-01-05 14:45:28.742895	09CKHPS4880H1ZJ	bill	1429600.51	\N	2025-04-01	t	28	f	09CKHPS4880H1ZJ
2026-01-05 14:42:45.981573	09CKHPS4880H1ZJ	bill	1285600.03	\N	2025-04-01	t	27	f	09CKHPS4880H1ZJ
2026-01-05 15:16:50.999088	CASH	bill	1450152.00	\N	2026-01-05	f	37	t	CASH
2026-01-05 15:16:02.341345	CASH	bill	1007050.00	\N	2026-01-05	t	36	t	CASH
2026-01-05 15:15:27.185074	CASH	bill	805640.00	\N	2026-01-05	t	35	f	CASH
2026-01-05 14:57:32.506112	CASH	stock	5.30	\N	2026-01-05	t	60	f	CASH
2026-01-05 14:54:42.876054	CASH	bill	36782.00	\N	2025-04-07	f	30	t	CASH
2026-02-23 16:33:17.111978	\N	bill	133.00	\N	2026-02-23	f	42	t	\N
2026-02-23 16:39:20.058509	\N	bill	1144.00	\N	2026-02-23	f	43	t	\N
2026-02-23 16:45:47.061901	\N	bill	1258.00	\N	2026-02-23	f	46	t	\N
2026-02-23 16:46:59.163453	\N	bill	114.00	\N	2026-02-23	f	47	t	\N
2026-02-23 16:50:58.844591	\N	bill	152298.00	\N	2026-02-23	f	48	t	09AAIFM8172BIZ7
2026-02-23 16:57:22.089399	\N	bill	125.00	\N	2026-02-23	f	49	t	\N
2026-02-23 17:02:28.180815	\N	bill	125.00	\N	2026-02-23	f	50	t	\N
2026-02-23 17:03:32.376885	\N	bill	12588.00	\N	2026-02-23	f	51	t	\N
2026-02-23 17:07:35.968184	\N	bill	127134.00	\N	2026-02-23	f	52	t	\N
2026-02-23 17:09:04.805011	\N	bill	343.00	\N	2026-02-23	f	53	t	\N
2026-02-23 17:09:48.636133	\N	bill	15583.00	\N	2026-02-23	f	54	t	\N
2026-02-23 17:12:43.531133	\N	cash	100000.00	\N	2026-02-23	t	59	f	09AASFR9064P1ZY
2026-02-23 17:29:29.83679	\N	bill	12691.00	\N	2026-02-23	f	55	t	QQQQQQ
2026-02-24 07:33:48.59366	\N	bill	499.00	\N	2026-02-24	f	56	t	\N
2026-02-25 21:29:51.606795	\N	bill	133507.00	\N	2026-02-26	f	57	t	\N
\.


--
-- Data for Name: journal_entry; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.journal_entry (id, gstin, entry_type, amount, remark_id, dated, linked_row_id, is_bank, is_debit) FROM stdin;
\.


--
-- Data for Name: remarks; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.remarks (remark_id, gstin, remark, cust_id) FROM stdin;
167	27ABCDE1234F1Z5	Purchase from supplier	27ABCDE1234F1Z5
166	27ABCDE1234F1Z5	Purchase from supplier	27ABCDE1234F1Z5
169	09CKHPS4880H1ZJ	Bill entry created via unified function	09CKHPS4880H1ZJ
168	09CKHPS4880H1ZJ	Bill entry created via unified function	09CKHPS4880H1ZJ
\.


--
-- Data for Name: stock; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.stock (id, dated, gstin, purity, weight, bank, is_debit, cust_id) FROM stdin;
60	2026-01-05	CASH	18CT	5.300	t	f	CASH
\.


--
-- Name: bill_credit_summary_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.bill_credit_summary_id_seq', 28, true);


--
-- Name: bill_details_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.bill_details_id_seq', 20, true);


--
-- Name: bill_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.bill_id_seq', 57, true);


--
-- Name: cash_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.cash_id_seq', 59, true);


--
-- Name: customer_details_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.customer_details_id_seq', 30, true);


--
-- Name: gold_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.gold_id_seq', 12, true);


--
-- Name: remarks_remark_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.remarks_remark_id_seq', 169, true);


--
-- Name: stock_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.stock_id_seq', 60, true);


--
-- Name: bill_credit_summary bill_credit_summary_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.bill_credit_summary
    ADD CONSTRAINT bill_credit_summary_pkey PRIMARY KEY (id);


--
-- Name: bill_credit_summary bill_credit_summary_purity_bank_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.bill_credit_summary
    ADD CONSTRAINT bill_credit_summary_purity_bank_key UNIQUE (purity, bank);


--
-- Name: bill_details bill_details_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.bill_details
    ADD CONSTRAINT bill_details_pkey PRIMARY KEY (id);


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
-- Name: customer_details customer_details_cust_id_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.customer_details
    ADD CONSTRAINT customer_details_cust_id_unique UNIQUE (cust_id);


--
-- Name: customer_details customer_details_id_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.customer_details
    ADD CONSTRAINT customer_details_id_unique UNIQUE (id);


--
-- Name: customer_details customer_details_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.customer_details
    ADD CONSTRAINT customer_details_pkey PRIMARY KEY (cust_id);


--
-- Name: gold gold_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.gold
    ADD CONSTRAINT gold_pkey PRIMARY KEY (id);


--
-- Name: journal_entry journal_entry_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.journal_entry
    ADD CONSTRAINT journal_entry_pkey PRIMARY KEY (id);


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
-- Name: customer_details trg_customer_cust_id; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_customer_cust_id BEFORE INSERT ON public.customer_details FOR EACH ROW EXECUTE FUNCTION public.trg_set_customer_cust_id();


--
-- Name: bill trg_update_bill_credit_summary; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_update_bill_credit_summary AFTER INSERT ON public.bill FOR EACH ROW EXECUTE FUNCTION public.update_bill_credit_summary();


--
-- Name: bill bill_cust_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.bill
    ADD CONSTRAINT bill_cust_id_fkey FOREIGN KEY (cust_id) REFERENCES public.customer_details(cust_id);


--
-- Name: bill_details bill_details_cust_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.bill_details
    ADD CONSTRAINT bill_details_cust_id_fkey FOREIGN KEY (cust_id) REFERENCES public.customer_details(cust_id);


--
-- Name: cash cash_cust_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cash
    ADD CONSTRAINT cash_cust_id_fkey FOREIGN KEY (cust_id) REFERENCES public.customer_details(cust_id);


--
-- Name: gold gold_cust_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.gold
    ADD CONSTRAINT gold_cust_id_fkey FOREIGN KEY (cust_id) REFERENCES public.customer_details(cust_id);


--
-- Name: journal journal_cust_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.journal
    ADD CONSTRAINT journal_cust_id_fkey FOREIGN KEY (cust_id) REFERENCES public.customer_details(cust_id);


--
-- Name: journal journal_remark_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.journal
    ADD CONSTRAINT journal_remark_id_fkey FOREIGN KEY (remark_id) REFERENCES public.remarks(remark_id);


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

