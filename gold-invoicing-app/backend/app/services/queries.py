import logging
import math
import pandas as pd
from datetime import date, datetime
from decimal import Decimal
from typing import Any, Dict, List, Optional, Union

from sqlalchemy.sql import text

logging.basicConfig(level=logging.INFO)

try:
    from db import get_db_connection
    from flask import g as flask_g
except Exception as e:
    logging.error("Failed to import get_db_connection: %s", e)
    raise


def _get_company():
    try:
        return flask_g.company
    except RuntimeError:
        # outside request context (e.g. tests)
        return 'rajsi'


# ──────────────────────────────────────────────
# UTILITY
# ──────────────────────────────────────────────

def run_paginated_query(query, conn, params=None, page=1, page_size=20,
                        sort_by=None, sort_order='asc', allowed_sort_cols=None):
    if params is None:
        params = {}
    base_query = query.strip().rstrip(';')

    if sort_by and allowed_sort_cols:
        if sort_by not in allowed_sort_cols:
            sort_by = None

    if sort_by:
        order = 'ASC' if (sort_order or '').lower() == 'asc' else 'DESC'
        base_query += f" ORDER BY {sort_by} {order}"

    offset = (page - 1) * page_size

    df = pd.read_sql(text(base_query), conn, params=params)
    df = df.astype(object).where(pd.notnull(df), None)
    for col in df.columns:
        for i in range(len(df)):
            if pd.isna(df.at[i, col]):
                df.at[i, col] = None
    return df.to_dict(orient="records")


def get_table_data(table_name, filters=None, params=None, page=1, page_size=20,
                   sort_by=None, sort_order='asc', start_date=None, end_date=None):
    if filters is None:
        filters = []
    if params is None:
        params = {}

    conn = get_db_connection(_get_company())
    query = f"SELECT * FROM {table_name}"

    if start_date and end_date:
        filters.append("dated BETWEEN :start_date AND :end_date")
        params["start_date"] = start_date
        params["end_date"] = end_date

    if filters:
        query += " WHERE " + " AND ".join(filters)

    try:
        df0 = pd.read_sql(text(f"SELECT * FROM {table_name} LIMIT 0"), conn)
        allowed_sort_cols = list(df0.columns)
        return run_paginated_query(query, conn, params, page, page_size,
                                   sort_by, sort_order, allowed_sort_cols=allowed_sort_cols)
    finally:
        conn.close()


def insert_record(table_name, data):
    conn = get_db_connection(_get_company())
    cols = ', '.join(data.keys())
    placeholders = ', '.join([f":{k}" for k in data.keys()])
    query = text(f"INSERT INTO {table_name} ({cols}) VALUES ({placeholders}) RETURNING *")
    try:
        result = conn.execute(query, data)
        conn.commit()
        row = result.fetchone()
        if row:
            return {"status": "success", "data": dict(row._mapping)}
        return {"status": "success"}
    except Exception as e:
        return {"status": "error", "message": str(e)}
    finally:
        conn.close()


_TABLE_PK = {
    'customer_details': 'cust_id',
    'remarks': 'remark_id',
}

def update_record_by_id(table_name, record_id, data):
    conn = get_db_connection(_get_company())
    pk_col = _TABLE_PK.get(table_name, 'id')
    # Exclude PK and read-only columns from the SET clause
    excluded = {pk_col, 'id', 'created_at', 'remark_id', 'cust_id'}
    update_data = {k: v for k, v in data.items() if k not in excluded}
    if not update_data:
        return {"status": "error", "message": "No updatable fields provided"}
    set_clause = ', '.join([f"{k} = :{k}" for k in update_data])
    update_data['pk_val'] = record_id
    query = text(f"UPDATE {table_name} SET {set_clause} WHERE {pk_col} = :pk_val")
    try:
        conn.execute(query, update_data)
        conn.commit()
        return {"status": "updated"}
    except Exception as e:
        return {"status": "error", "message": str(e)}
    finally:
        conn.close()


def delete_record_by_id(table_name, record_id):
    conn = get_db_connection(_get_company())
    query = text(f"DELETE FROM {table_name} WHERE id = :record_id")
    try:
        conn.execute(query, {"record_id": record_id})
        conn.commit()
        return {"status": "deleted"}
    except Exception as e:
        return {"status": "error", "message": str(e)}
    finally:
        conn.close()


def get_table_schema(table_name: str) -> Dict[str, Any]:
    conn = get_db_connection(_get_company())
    if not conn:
        return {"status": "error", "message": "Failed to get database connection"}
    try:
        query = text("""
            SELECT column_name, data_type, is_nullable, character_maximum_length
            FROM information_schema.columns
            WHERE table_name = :table_name
        """)
        result = conn.execute(query, {"table_name": table_name}).mappings()
        schema_details = [
            {
                "column_name": row["column_name"],
                "data_type": row["data_type"],
                "is_nullable": row["is_nullable"],
                "character_maximum_length": row["character_maximum_length"],
            }
            for row in result
        ]
        return {"status": "success", "schema": schema_details}
    except Exception as e:
        return {"status": "error", "message": str(e)}
    finally:
        conn.close()


def run_free_query(raw_query: str, page: int = 1, page_size: int = 50,
                   sort_by: str = None, sort_order: str = 'asc'):
    conn = get_db_connection(_get_company())
    if not conn:
        return {"status": "error", "message": "Failed to get a database connection."}
    try:
        base_query = raw_query.strip().rstrip(';')
        if sort_by:
            base_query += f" ORDER BY {sort_by} {sort_order.upper()}"
        offset = (page - 1) * page_size
        df = pd.read_sql(text(base_query), conn)
        df = df.astype(object).where(pd.notnull(df), None)
        return df.to_dict(orient="records")
    finally:
        conn.close()


# ──────────────────────────────────────────────
# JOURNAL WRAPPERS
# These call the PostgreSQL stored procs:
#   insert_journal / update_journal / delete_journal
# ──────────────────────────────────────────────

def insert_journal_entry(
    entry_type_or_data,
    cust_id: Optional[str] = None,
    is_debit: Optional[bool] = None,
    dated: Optional[date] = None,
    bank: bool = False,
    remark_text: Optional[str] = None,
    bill_no: Optional[str] = None,
    purity: Optional[str] = None,
    weight: Optional[Union[float, Decimal]] = None,
    rate: Optional[Union[float, Decimal]] = None,
    amount: Optional[Union[float, Decimal]] = None,
    description: Optional[str] = None,
) -> Dict[str, Any]:
    """Calls insert_journal() PostgreSQL function."""
    conn = get_db_connection(_get_company())
    if not conn:
        return {"status": "error", "message": "Failed to get a database connection."}

    trans = conn.begin()
    try:
        if isinstance(entry_type_or_data, dict):
            d = entry_type_or_data
            entry_type  = d.get('entry_type')
            cust_id     = d.get('cust_id')
            is_debit    = d.get('is_debit')
            dated       = d.get('dated')
            bank        = d.get('bank', False)
            remark_text = d.get('remark_text')
            bill_no     = d.get('bill_no')
            purity      = d.get('purity')
            weight      = d.get('weight')
            rate        = d.get('rate')
            amount      = d.get('amount', d.get('cash_amount'))
            description = d.get('description')
        else:
            entry_type = entry_type_or_data

        if isinstance(dated, str):
            dated = datetime.strptime(dated, '%Y-%m-%d').date()
        if dated is None:
            dated = date.today()

        query = text("""
            SELECT * FROM public.insert_journal(
                p_entry_type  := :entry_type,
                p_cust_id     := :cust_id,
                p_is_debit    := :is_debit,
                p_dated       := :dated,
                p_bank        := :bank,
                p_remark_text := :remark_text,
                p_bill_no     := :bill_no,
                p_purity      := :purity,
                p_weight      := :weight,
                p_rate        := :rate,
                p_amount      := :amount,
                p_description := :description
            )
        """)
        logging.info("insert_journal_entry: entry_type=%s cust_id=%s is_debit=%s",
                     entry_type, cust_id, is_debit)
        result = conn.execute(query, {
            'entry_type': entry_type, 'cust_id': cust_id, 'is_debit': is_debit,
            'dated': dated, 'bank': bank, 'remark_text': remark_text,
            'bill_no': bill_no, 'purity': purity, 'weight': weight,
            'rate': rate, 'amount': amount, 'description': description,
        })
        row = result.fetchone()
        if row:
            trans.commit()
            return {
                "status": "success",
                "journal_ts": row[0],
                "entry_type": row[1],
                "entry_id":   row[2],
                "bill_no":    row[3],
                "amount":     row[4],
                "is_debit":   row[5],
            }
        trans.rollback()
        return {"status": "error", "message": "No result returned from insert_journal"}

    except Exception as e:
        try:
            trans.rollback()
        except Exception:
            pass
        logging.error("insert_journal_entry failed: %s", e, exc_info=True)
        return {"status": "error", "message": str(e), "error_type": type(e).__name__}
    finally:
        try:
            conn.close()
        except Exception:
            pass


def update_journal_entry(
    entry_type_or_data,
    entry_id: Optional[int] = None,
    cust_id: Optional[str] = None,
    is_debit: Optional[bool] = None,
    dated: Optional[date] = None,
    bank: bool = False,
    remark_text: Optional[str] = None,
    purity: Optional[str] = None,
    weight: Optional[Union[float, Decimal]] = None,
    rate: Optional[Union[float, Decimal]] = None,
    amount: Optional[Union[float, Decimal]] = None,
    description: Optional[str] = None,
) -> Dict[str, Any]:
    """Calls update_journal() PostgreSQL function."""
    conn = get_db_connection(_get_company())
    if not conn:
        return {"status": "error", "message": "Failed to get a database connection."}

    trans = conn.begin()
    try:
        if isinstance(entry_type_or_data, dict):
            d = entry_type_or_data
            entry_type  = d.get('entry_type')
            entry_id    = d.get('entry_id')
            cust_id     = d.get('cust_id')
            is_debit    = d.get('is_debit')
            dated       = d.get('dated')
            bank        = d.get('bank', False)
            remark_text = d.get('remark_text') or d.get('remark')
            purity      = d.get('purity')
            weight      = d.get('weight')
            rate        = d.get('rate')
            amount      = d.get('amount', d.get('cash_amount'))
            description = d.get('description')
        else:
            entry_type = entry_type_or_data

        if isinstance(dated, str):
            try:
                dated = datetime.strptime(dated, '%Y-%m-%d').date()
            except (ValueError, TypeError):
                dated = None

        query = text("""
            SELECT * FROM public.update_journal(
                p_entry_type  := :entry_type,
                p_entry_id    := :entry_id,
                p_cust_id     := :cust_id,
                p_is_debit    := :is_debit,
                p_dated       := :dated,
                p_bank        := :bank,
                p_remark_text := :remark_text,
                p_purity      := :purity,
                p_weight      := :weight,
                p_rate        := :rate,
                p_amount      := :amount,
                p_description := :description
            )
        """)
        logging.info("update_journal_entry: entry_type=%s entry_id=%s", entry_type, entry_id)
        result = conn.execute(query, {
            'entry_type': entry_type, 'entry_id': entry_id, 'cust_id': cust_id,
            'is_debit': is_debit, 'dated': dated, 'bank': bank,
            'remark_text': remark_text, 'purity': purity, 'weight': weight,
            'rate': rate, 'amount': amount, 'description': description,
        })
        row = result.fetchone()
        if row:
            trans.commit()
            return {
                "status":     "success",
                "journal_ts": row[0],
                "entry_type": row[1],
                "entry_id":   row[2],
                "amount":     row[3],
                "is_debit":   row[4],
            }
        trans.rollback()
        return {"status": "error", "message": "No row returned by update_journal"}

    except Exception as e:
        try:
            trans.rollback()
        except Exception:
            pass
        logging.error("update_journal_entry failed: %s", e, exc_info=True)
        return {"status": "error", "message": str(e), "error_type": type(e).__name__}
    finally:
        try:
            conn.close()
        except Exception:
            pass


def delete_journal_entry(
    entry_type_or_data,
    entry_id: Optional[int] = None,
    bill_no: Optional[str] = None,
) -> Dict[str, Any]:
    """Calls delete_journal() PostgreSQL function."""
    conn = get_db_connection(_get_company())
    if not conn:
        return {"status": "error", "message": "Failed to get a database connection."}

    trans = conn.begin()
    try:
        if isinstance(entry_type_or_data, dict):
            d = entry_type_or_data
            entry_type = d.get('entry_type')
            entry_id   = d.get('entry_id')
            bill_no    = d.get('bill_no')
        else:
            entry_type = entry_type_or_data

        query = text("""
            SELECT * FROM public.delete_journal(
                p_entry_type := :entry_type,
                p_entry_id   := :entry_id,
                p_bill_no    := :bill_no
            )
        """)
        logging.info("delete_journal_entry: entry_type=%s entry_id=%s bill_no=%s",
                     entry_type, entry_id, bill_no)
        result = conn.execute(query, {
            'entry_type': entry_type,
            'entry_id': entry_id,
            'bill_no': bill_no,
        })
        row = result.fetchone()
        if row:
            trans.commit()
            return {
                "status":     "success",
                "journal_ts": row[0],
                "entry_type": row[1],
                "entry_id":   row[2],
                "bill_no":    row[3],
                "amount":     row[4],
                "is_debit":   row[5],
            }
        trans.rollback()
        return {"status": "error", "message": "No row returned by delete_journal"}

    except Exception as e:
        try:
            trans.rollback()
        except Exception:
            pass
        logging.error("delete_journal_entry failed: %s", e, exc_info=True)
        return {"status": "error", "message": str(e), "error_type": type(e).__name__}
    finally:
        try:
            conn.close()
        except Exception:
            pass


def batch_insert_journal_entries(entry_list: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Batch inserts multiple entries atomically via insert_journal stored proc.
    Rolls back the entire batch on first failure.
    """
    conn = get_db_connection(_get_company())
    if not conn:
        return {"status": "error", "message": "Failed to get database connection."}

    trans = conn.begin()
    all_results = []
    i = -1  # guard against UnboundLocalError if list is empty

    try:
        for i, entry in enumerate(entry_list):
            dated = entry.get("dated")
            if isinstance(dated, str):
                entry["dated"] = datetime.strptime(dated, '%Y-%m-%d').date()

            query = text("""
                SELECT * FROM public.insert_journal(
                    p_entry_type  := :entry_type,
                    p_cust_id     := :cust_id,
                    p_is_debit    := :is_debit,
                    p_dated       := :dated,
                    p_bank        := :bank,
                    p_remark_text := :remark_text,
                    p_bill_no     := :bill_no,
                    p_purity      := :purity,
                    p_weight      := :weight,
                    p_rate        := :rate,
                    p_amount      := :amount,
                    p_description := :description
                )
            """)
            result = conn.execute(query, {
                'entry_type':  entry.get('entry_type'),
                'cust_id':     entry.get('cust_id'),
                'is_debit':    entry.get('is_debit'),
                'dated':       entry.get('dated', date.today()),
                'bank':        entry.get('bank', False),
                'remark_text': entry.get('remark_text'),
                'bill_no':     entry.get('bill_no'),
                'purity':      entry.get('purity'),
                'weight':      entry.get('weight'),
                'rate':        entry.get('rate'),
                'amount':      entry.get('amount', entry.get('cash_amount')),
                'description': entry.get('description'),
            })
            row = result.fetchone()
            if not row:
                trans.rollback()
                return {"status": "error", "message": "No result returned", "failed_index": i}
            all_results.append({
                "journal_ts": row[0], "entry_type": row[1],
                "entry_id": row[2], "bill_no": row[3],
                "amount": row[4], "is_debit": row[5],
            })

        trans.commit()
        return {"status": "success", "results": all_results}

    except Exception as e:
        try:
            trans.rollback()
        except Exception:
            pass
        logging.error("batch_insert_journal_entries failed at index %s: %s", i, e, exc_info=True)
        return {"status": "error", "message": str(e), "error_type": type(e).__name__, "failed_index": i}
    finally:
        try:
            conn.close()
        except Exception:
            pass


# ──────────────────────────────────────────────
# STOCK SUMMARY
# ──────────────────────────────────────────────

def get_stock_summary() -> Dict[str, Any]:
    """Returns current WAC stock summary (one row per purity)."""
    conn = get_db_connection(_get_company())
    if not conn:
        return {"status": "error", "message": "Failed to get database connection"}
    try:
        df = pd.read_sql(
            text("SELECT purity, total_weight, avg_rate, last_updated FROM stock_summary ORDER BY purity"),
            conn
        )
        df = df.astype(object).where(pd.notnull(df), None)
        return {"status": "success", "data": df.to_dict(orient="records")}
    except Exception as e:
        logging.error("get_stock_summary failed: %s", e)
        return {"status": "error", "message": str(e)}
    finally:
        conn.close()


def recalculate_stock_summary_fn() -> Dict[str, Any]:
    """
    Calls recalculate_stock_summary() DB function — replays all stock rows
    in date/id order and recomputes WAC from scratch.
    Use after any manual DELETE or UPDATE on the stock table.
    """
    conn = get_db_connection(_get_company())
    if not conn:
        return {"status": "error", "message": "Failed to get database connection"}
    trans = conn.begin()
    try:
        result = conn.execute(text("SELECT * FROM recalculate_stock_summary()"))
        rows = [dict(r._mapping) for r in result.fetchall()]
        trans.commit()
        return {"status": "success", "data": rows}
    except Exception as e:
        try:
            trans.rollback()
        except Exception:
            pass
        logging.error("recalculate_stock_summary_fn failed: %s", e)
        return {"status": "error", "message": str(e)}
    finally:
        conn.close()


# ──────────────────────────────────────────────
# BILL
# ──────────────────────────────────────────────

def insert_full_bill(bill_header: dict, items: list, totals: dict) -> dict:
    """
    Inserts a complete multi-item bill in one transaction:
    1. Resolves cust_id from header (or falls back to gstin lookup)
    2. Inserts one row per item into `bill` table (stores rates, not computed totals)
    3. Inserts one row into `journal` (entry_type='bill', bill_no stored, amount=grand_total)
    """
    conn = get_db_connection(_get_company())
    if not conn:
        return {"status": "error", "message": "Failed to get database connection"}

    trans = conn.begin()
    try:
        logging.info("[insert_full_bill] bill_header: %s", bill_header)
        logging.info("[insert_full_bill] items count: %d", len(items))
        logging.info("[insert_full_bill] totals: %s", totals)

        gstin       = bill_header.get("customerGstin") or None
        bill_no     = bill_header.get("billNumber") or "N/A"
        is_debit    = bool(bill_header.get("isDebit", True))
        bank        = bool(bill_header.get("bank", False))
        customer_name = bill_header.get("customerName") or None

        # Parse date
        dated_raw = bill_header.get("date")
        if isinstance(dated_raw, str) and dated_raw:
            try:
                dated = datetime.strptime(dated_raw, "%Y-%m-%d").date()
            except ValueError:
                dated = date.today()
        else:
            dated = date.today()

        # Totals from frontend
        grand_total       = float(totals.get("grandTotal", 0) or 0)
        cgst_amount       = float(totals.get("cgstAmount", 0) or 0)
        sgst_amount       = float(totals.get("sgstAmount", 0) or 0)
        igst_amount       = float(totals.get("igstAmount", 0) or 0)
        hallmarking_total = float(totals.get("hallmarkingTotal", 0) or 0)

        # Compute tax RATES from amounts + per-item taxable total
        taxable_total = sum(float(item.get("amount", 0) or 0) for item in items)
        if taxable_total > 0:
            cgst_rate = round(cgst_amount / taxable_total * 100, 2)
            sgst_rate = round(sgst_amount / taxable_total * 100, 2)
            igst_rate = round(igst_amount / taxable_total * 100, 2)
        else:
            cgst_rate = sgst_rate = igst_rate = 0.0

        # Step 1: Resolve cust_id
        cust_id = bill_header.get("customerCustId") or None
        logging.info("[insert_full_bill] Step1: cust_id='%s' gstin='%s'", cust_id, gstin)
        if not cust_id and gstin:
            row = conn.execute(
                text("SELECT cust_id FROM customer_details WHERE gstin = :gstin LIMIT 1"),
                {"gstin": gstin}
            ).fetchone()
            if row:
                cust_id = row[0]
        logging.info("[insert_full_bill] Step1: final cust_id='%s'", cust_id)

        # Step 2: Insert each item into `bill`
        first_bill_id = None
        logging.info("[insert_full_bill] Step2: inserting %d item(s) into bill", len(items))
        for idx, item in enumerate(items):
            weight = float(item.get("weight", 0) or 0)
            rate   = float(item.get("rate", 0) or 0)
            amount = float(item.get("amount", 0) or 0)
            row = conn.execute(
                text("""
                    INSERT INTO bill
                        (bill_no, cust_id, customer_name, dated, description, hsn_sac, purity,
                         weight, rate, amount,
                         cgst_rate, sgst_rate, igst_rate,
                         hallmarking, is_debit, bank)
                    VALUES
                        (:bill_no, :cust_id, :customer_name, :dated, :description, :hsn_sac, :purity,
                         :weight, :rate, :amount,
                         :cgst_rate, :sgst_rate, :igst_rate,
                         :hallmarking, :is_debit, :bank)
                    RETURNING id
                """),
                {
                    "bill_no": bill_no, "cust_id": cust_id, "customer_name": customer_name,
                    "dated": dated, "description": item.get("description"),
                    "hsn_sac": item.get("hsnSac"), "purity": item.get("purity"),
                    "weight": weight, "rate": rate, "amount": amount,
                    "cgst_rate": cgst_rate, "sgst_rate": sgst_rate, "igst_rate": igst_rate,
                    "hallmarking": hallmarking_total,
                    "is_debit": is_debit, "bank": bank,
                }
            )
            inserted_id = row.fetchone()[0]
            if first_bill_id is None:
                first_bill_id = inserted_id
            logging.info("[insert_full_bill] Step2 item[%d] inserted id=%d", idx, inserted_id)

        # Step 3: Insert into journal
        logging.info("[insert_full_bill] Step3: journal insert bill_no='%s' amount=%s", bill_no, grand_total)
        journal_row = conn.execute(
            text("""
                INSERT INTO journal
                    (cust_id, entry_type, bill_no, amount, dated, bank, is_debit)
                VALUES
                    (:cust_id, 'bill', :bill_no, :amount, :dated, :bank, :is_debit)
                RETURNING id
            """),
            {
                "cust_id": cust_id, "bill_no": bill_no,
                "amount": grand_total, "dated": dated,
                "bank": bank, "is_debit": is_debit,
            }
        )
        journal_ts = journal_row.fetchone()[0]
        logging.info("[insert_full_bill] Step3: journal inserted id=%s", journal_ts)

        trans.commit()
        logging.info("[insert_full_bill] committed: first_bill_id=%s grand_total=%s", first_bill_id, grand_total)
        return {
            "status":     "success",
            "bill_id":    first_bill_id,
            "journal_ts": str(journal_ts),
            "grand_total": grand_total,
        }

    except Exception as e:
        try:
            trans.rollback()
            logging.error("[insert_full_bill] rolled back: %s", e, exc_info=True)
        except Exception as rb_err:
            logging.error("[insert_full_bill] rollback also failed: %s", rb_err)
        return {"status": "error", "message": str(e)}
    finally:
        try:
            conn.close()
        except Exception:
            pass
