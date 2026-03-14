import logging
import os

from flask import Blueprint, jsonify, request

from app.services.queries import (
    batch_insert_journal_entries,
    delete_journal_entry,
    delete_record_by_id,
    get_stock_summary,
    get_table_data,
    get_table_schema,
    insert_full_bill,
    insert_journal_entry,
    insert_record,
    recalculate_stock_summary_fn,
    run_free_query,
    update_journal_entry,
    update_record_by_id,
)

logging.basicConfig(level=logging.INFO)

queries_bp = Blueprint("queries_bp", __name__)

# Tables allowed for generic GET /all, /schema routes.
# stock_summary is read-only — write happens via trigger, recalculate via dedicated route.
ALLOWED_TABLES = {
    'bill', 'cash', 'stock', 'journal',
    'customer_details', 'remarks', 'stock_summary',
}

# Tables that accept raw INSERT/UPDATE/DELETE via generic routes.
# stock, cash, remarks, bill must go through stored functions (insert_journal etc.)
WRITABLE_TABLES = {'customer_details'}


@queries_bp.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok"})


@queries_bp.route("/<table>/all", methods=["GET"])
def get_all_records(table):
    if table not in ALLOWED_TABLES:
        return jsonify({"error": f"Unknown table: {table}"}), 400
    try:
        page       = int(request.args.get("page", 1))
        page_size  = int(request.args.get("page_size", 20))
        sort_by    = request.args.get("sort_by")
        sort_order = request.args.get("sort_order", "asc")
        start_date = request.args.get("start_date")
        end_date   = request.args.get("end_date")

        reserved_keys = {"page", "page_size", "sort_by", "sort_order", "start_date", "end_date"}
        filters, params = [], {}

        def is_safe_identifier(name: str) -> bool:
            return isinstance(name, str) and name.replace("_", "").isalnum()

        for key, value in request.args.items():
            if key in reserved_keys or value is None or str(value).strip() == "":
                continue
            if key.endswith("_min"):
                col = key[:-4]
                if is_safe_identifier(col):
                    filters.append(f"{col} >= :{key}")
                    params[key] = value
            elif key.endswith("_max"):
                col = key[:-4]
                if is_safe_identifier(col):
                    filters.append(f"{col} <= :{key}")
                    params[key] = value
            elif is_safe_identifier(key):
                filters.append(f"{key} = :{key}")
                params[key] = value

        result = get_table_data(table, filters, params, page, page_size,
                                sort_by, sort_order, start_date, end_date)
        return jsonify(result)
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@queries_bp.route("/<table>/add", methods=["POST"])
def add_record(table):
    if table not in WRITABLE_TABLES:
        return jsonify({"error": f"Direct writes to '{table}' are not allowed. Use the appropriate journal route."}), 400
    try:
        result = insert_record(table, request.json)
        return jsonify(result)
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@queries_bp.route("/<table>/update/<int:record_id>", methods=["PUT"])
def update_record(table, record_id):
    if table not in WRITABLE_TABLES:
        return jsonify({"error": f"Direct writes to '{table}' are not allowed. Use the appropriate journal route."}), 400
    try:
        result = update_record_by_id(table, record_id, request.json)
        return jsonify(result)
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@queries_bp.route("/<table>/delete/<int:record_id>", methods=["DELETE"])
def delete_record(table, record_id):
    if table not in WRITABLE_TABLES:
        return jsonify({"error": f"Direct writes to '{table}' are not allowed. Use the appropriate journal route."}), 400
    try:
        result = delete_record_by_id(table, record_id)
        return jsonify(result)
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@queries_bp.route("/<table>/schema", methods=["GET"])
def get_table_schema_route(table):
    if table not in ALLOWED_TABLES:
        return jsonify({"error": f"Unknown table: {table}"}), 400
    try:
        result = get_table_schema(table)
        return jsonify(result)
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ── Journal routes ──

@queries_bp.route("/journal/entry", methods=["POST"])
def add_journal_entry():
    try:
        result = insert_journal_entry(request.json)
        return jsonify(result)
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@queries_bp.route("/journal/update", methods=["POST"])
def update_journal_entry_route():
    try:
        data = request.json
        if not data or "entry_id" not in data:
            return jsonify({"status": "error", "message": "Missing 'entry_id'"}), 400
        result = update_journal_entry(data)
        return jsonify(result)
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500


@queries_bp.route("/journal/delete", methods=["POST"])
def delete_journal_entry_route():
    try:
        data = request.json
        if not data or "entry_type" not in data:
            return jsonify({"status": "error", "message": "Missing 'entry_type'"}), 400
        # Bills require bill_no; others require entry_id
        if data.get("entry_type") == "bill":
            if not data.get("bill_no"):
                return jsonify({"status": "error", "message": "Missing 'bill_no' for bill deletion"}), 400
        else:
            if "entry_id" not in data:
                return jsonify({"status": "error", "message": "Missing 'entry_id'"}), 400
        result = delete_journal_entry(data)
        return jsonify(result)
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500


@queries_bp.route("/journal/entries", methods=["POST"])
def add_batch_journal_entries():
    try:
        data = request.json
        if not isinstance(data, list):
            return jsonify({"status": "error", "message": "Payload must be a list"}), 400
        result = batch_insert_journal_entries(data)
        return jsonify(result), 200 if result["status"] == "success" else 500
    except Exception as e:
        return jsonify({"status": "error", "message": str(e), "error_type": type(e).__name__}), 500


# ── Free SQL query ──

@queries_bp.route("/free", methods=["POST"])
def execute_free_query():
    try:
        data       = request.json
        password   = data.get("password")
        raw_query  = data.get("query")
        REQUIRED_PASSWORD = os.environ.get("FREE_QUERY_PASSWORD", "mdkjpass")

        if not password or password != REQUIRED_PASSWORD:
            return jsonify({"status": "error", "message": "Invalid password"}), 403
        if not raw_query:
            return jsonify({"status": "error", "message": "Missing SQL 'query'"}), 400

        page       = int(data.get("page", 1))
        page_size  = int(data.get("page_size", 50))
        sort_by    = data.get("sort_by")
        sort_order = data.get("sort_order", "asc")
        results    = run_free_query(raw_query, page, page_size, sort_by, sort_order)
        return jsonify({"status": "success", "data": results})
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500


# ── Stock summary ──

@queries_bp.route("/stock_summary/all", methods=["GET"])
def stock_summary_all():
    """Returns WAC summary: purity, total_weight, avg_rate, last_updated."""
    try:
        result = get_stock_summary()
        status_code = 200 if result.get("status") == "success" else 500
        return jsonify(result), status_code
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500


@queries_bp.route("/stock_summary/recalculate", methods=["POST"])
def stock_summary_recalculate():
    """
    Replays all stock rows in date/id order and recomputes WAC from scratch.
    Call after any manual correction to the stock table.
    """
    try:
        result = recalculate_stock_summary_fn()
        status_code = 200 if result.get("status") == "success" else 500
        return jsonify(result), status_code
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500


# ── Bill submit ──

@queries_bp.route("/bill/submit", methods=["POST"])
def submit_full_bill():
    try:
        data        = request.json
        bill_header = data.get("bill_header", {})
        items       = data.get("items", [])
        totals      = data.get("totals", {})

        logging.info("[submit_full_bill] bill_header keys: %s", list(bill_header.keys()))
        logging.info("[submit_full_bill] item count: %d", len(items))
        logging.info("[submit_full_bill] totals: %s", totals)

        if not items:
            return jsonify({"status": "error", "message": "No items provided"}), 400

        result      = insert_full_bill(bill_header, items, totals)
        status_code = 200 if result.get("status") == "success" else 500
        return jsonify(result), status_code
    except Exception as e:
        logging.error("[submit_full_bill] unhandled exception: %s", e, exc_info=True)
        return jsonify({"status": "error", "message": str(e)}), 500
