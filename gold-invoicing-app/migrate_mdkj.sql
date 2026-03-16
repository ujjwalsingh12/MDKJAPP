-- ============================================================
-- MDKJ FRESH SCHEMA SETUP
-- Date: 2026-03-16
-- DB: gold_db_mdkj
-- Drop old empty tables, apply new schema from db_restructure.sql
-- ============================================================

-- Drop old functions/triggers first
DROP FUNCTION IF EXISTS unified_insert_journal_entry CASCADE;
DROP FUNCTION IF EXISTS unified_update_journal_entry CASCADE;
DROP FUNCTION IF EXISTS unified_delete_journal_entry CASCADE;
DROP FUNCTION IF EXISTS delete_cash_entry             CASCADE;
DROP FUNCTION IF EXISTS update_cash_entry             CASCADE;
DROP FUNCTION IF EXISTS log_journal_entry             CASCADE;
DROP FUNCTION IF EXISTS update_bill_credit_summary    CASCADE;
DROP FUNCTION IF EXISTS trg_set_customer_cust_id      CASCADE;
DROP FUNCTION IF EXISTS generate_cust_id              CASCADE;

-- Drop old tables (CASCADE handles FK constraints)
DROP TABLE IF EXISTS journal_entry       CASCADE;
DROP TABLE IF EXISTS bill_credit_summary CASCADE;
DROP TABLE IF EXISTS bill_details        CASCADE;
DROP TABLE IF EXISTS gold                CASCADE;
DROP TABLE IF EXISTS bill                CASCADE;
DROP TABLE IF EXISTS stock               CASCADE;
DROP TABLE IF EXISTS cash                CASCADE;
DROP TABLE IF EXISTS remarks             CASCADE;
DROP TABLE IF EXISTS journal             CASCADE;
DROP TABLE IF EXISTS customer_details    CASCADE;
