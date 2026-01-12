# Backend Codebase Map
- Project root: `/Users/ujjwalsingh/development/MDKJ/MDKJAPP/gold-invoicing-app/backend`
- Generated: `2026-01-05T21:02:05.126464`

---
## Landmarks
- `app.py` / `wsgi.py`: entrypoints
- `app/routes/*`: Flask route blueprints/endpoints
- `app/services/*`: business logic / DB query layer
- `db.py`, `config.py`: database/config wiring
- `app/models.py`: data models (if ORM used)

---
## Routes (detected)
| File | Decorator | Rule | Methods | Function |
|---|---|---|---|---|
| `app/__init__.py` | `app.route` | `/` | `` | `home` |
| `app/_routes.py` | `main.route` | `/` | `` | `home` |
| `app/routes/customer.py` | `customer_bp.route` | `/health` | `` | `check` |
| `app/routes/entries.py` | `entries_bp.route` | `/delete` | `POST` | `delete` |
| `app/routes/entries.py` | `entries_bp.route` | `/insert` | `POST` | `insert` |
| `app/routes/queries.py` | `queries_bp.route` | `/<table>/add` | `POST` | `add_record` |
| `app/routes/queries.py` | `queries_bp.route` | `/<table>/all` | `GET` | `get_all_records` |
| `app/routes/queries.py` | `queries_bp.route` | `/<table>/customer/<gstin>` | `GET` | `get_by_gstin` |
| `app/routes/queries.py` | `queries_bp.route` | `/<table>/delete/<int:record_id>` | `DELETE` | `delete_record` |
| `app/routes/queries.py` | `queries_bp.route` | `/<table>/schema` | `GET` | `get_table_schema_route` |
| `app/routes/queries.py` | `queries_bp.route` | `/<table>/update/<int:record_id>` | `PUT` | `update_record` |
| `app/routes/queries.py` | `queries_bp.route` | `/free` | `POST` | `execute_free_query` |
| `app/routes/queries.py` | `queries_bp.route` | `/health` | `GET` | `health` |
| `app/routes/queries.py` | `queries_bp.route` | `/journal/delete` | `POST` | `delete_journal_entry` |
| `app/routes/queries.py` | `queries_bp.route` | `/journal/entries` | `POST` | `add_batch_journal_entries` |
| `app/routes/queries.py` | `queries_bp.route` | `/journal/entry` | `POST` | `add_journal_entry` |
| `app/routes/queries.py` | `queries_bp.route` | `/journal/update` | `POST` | `update_journal_entry` |


---
## Files
### `app.py`
- **Functions:** `create_app`
- **External/stdlib imports:**
  - `config`
  - `db`
  - `flask`
  - `routes.customer`
  - `routes.entries`
  - `routes.queries`
- **Depends on (resolved local):**
  - `config.py`
  - `db.py`
- **Used by:**
  - `app/models.py`
  - `wsgi.py`

### `app/__init__.py`
- **Functions:** `create_app`, `home`
- **External/stdlib imports:**
  - `config`
  - `db`
  - `flask`
  - `flask_cors`
- **Local imports:**
  - `app.routes.customer`
  - `app.routes.entries`
  - `app.routes.queries`
- **Depends on (resolved local):**
  - `app/routes/customer.py`
  - `app/routes/entries.py`
  - `app/routes/queries.py`
  - `config.py`
  - `db.py`
- **Routes in this file:**
  - `/` [] → `home` (`app.route`)

### `app/_routes.py`
- **Functions:** `home`
- **External/stdlib imports:**
  - `flask`
- **Routes in this file:**
  - `/` [] → `home` (`main.route`)

### `app/models.py`
- **Classes:** `Invoice`
- **External/stdlib imports:**
  - `.`
- **Depends on (resolved local):**
  - `app.py`

### `app/routes/__init__.py`
- **Functions:** `register_routes`
- **External/stdlib imports:**
  - `.customer`
  - `.entries`
  - `.queries`
- **Depends on (resolved local):**
  - `app/routes/customer.py`
  - `app/routes/entries.py`
  - `app/routes/queries.py`

### `app/routes/customer.py`
- **Functions:** `check`
- **External/stdlib imports:**
  - `flask`
- **Used by:**
  - `app/__init__.py`
  - `app/routes/__init__.py`
- **Routes in this file:**
  - `/health` [] → `check` (`customer_bp.route`)

### `app/routes/entries.py`
- **Functions:** `delete`, `insert`
- **External/stdlib imports:**
  - `flask`
- **Local imports:**
  - `app.services.journal`
- **Depends on (resolved local):**
  - `app/services/journal.py`
- **Used by:**
  - `app/__init__.py`
  - `app/routes/__init__.py`
- **Routes in this file:**
  - `/insert` [POST] → `insert` (`entries_bp.route`)
  - `/delete` [POST] → `delete` (`entries_bp.route`)

### `app/routes/queries.py`
- **Functions:** `add_batch_journal_entries`, `add_journal_entry`, `add_record`, `delete_journal_entry`, `delete_record`, `execute_free_query`, `get_all_records`, `get_by_gstin`, `get_table_schema_route`, `health`, `is_safe_identifier`, `update_journal_entry`, `update_record`
- **External/stdlib imports:**
  - `flask`
- **Local imports:**
  - `app.services.queries`
- **Depends on (resolved local):**
  - `app/services/queries.py`
- **Used by:**
  - `app/__init__.py`
  - `app/routes/__init__.py`
- **Routes in this file:**
  - `/health` [GET] → `health` (`queries_bp.route`)
  - `/<table>/all` [GET] → `get_all_records` (`queries_bp.route`)
  - `/<table>/customer/<gstin>` [GET] → `get_by_gstin` (`queries_bp.route`)
  - `/<table>/add` [POST] → `add_record` (`queries_bp.route`)
  - `/<table>/update/<int:record_id>` [PUT] → `update_record` (`queries_bp.route`)
  - `/<table>/delete/<int:record_id>` [DELETE] → `delete_record` (`queries_bp.route`)
  - `/journal/entry` [POST] → `add_journal_entry` (`queries_bp.route`)
  - `/journal/update` [POST] → `update_journal_entry` (`queries_bp.route`)
  - `/journal/delete` [POST] → `delete_journal_entry` (`queries_bp.route`)
  - `/journal/entries` [POST] → `add_batch_journal_entries` (`queries_bp.route`)
  - `/<table>/schema` [GET] → `get_table_schema_route` (`queries_bp.route`)
  - `/free` [POST] → `execute_free_query` (`queries_bp.route`)

### `app/services/__init__.py`

### `app/services/journal.py`
- **Functions:** `delete_entry`, `insert_entry`
- **External/stdlib imports:**
  - `db`
  - `sqlalchemy`
- **Depends on (resolved local):**
  - `db.py`
- **Used by:**
  - `app/routes/entries.py`

### `app/services/queries.py`
- **Functions:** `batch_insert_journal_entries`, `delete_record_by_id`, `get_db_connectionx`, `get_table_data`, `get_table_schema`, `init_db`, `insert_record`, `run_free_query`, `run_paginated_query`, `safe_format`, `unified_delete_journal_entry`, `unified_insert_journal_entry`, `unified_update_journal_entry`, `update_record_by_id`
- **External/stdlib imports:**
  - `datetime`
  - `db`
  - `decimal`
  - `flask_sqlalchemy`
  - `logging`
  - `math`
  - `pandas`
  - `sqlalchemy`
  - `sqlalchemy.orm`
  - `sqlalchemy.sql`
  - `typing`
- **Depends on (resolved local):**
  - `db.py`
- **Used by:**
  - `app/routes/queries.py`

### `app/utils/__init__.py`

### `app/utils/converters.py`
- **Functions:** `df_to_csv`, `df_to_excel`
- **External/stdlib imports:**
  - `io`
  - `pandas`

### `config.py`
- **Classes:** `Config`
- **External/stdlib imports:**
  - `os`
- **Used by:**
  - `app.py`
  - `app/__init__.py`

### `create.py`
- **Functions:** `read_selected_files`
- **External/stdlib imports:**
  - `os`

### `create_backend_docs.py`
- **Classes:** `FileInfo`, `ImportItem`, `RouteItem`
- **Functions:** `build_map`, `build_reverse_deps`, `classify_import`, `decorator_name`, `extract_methods_kw`, `get_str`, `is_skipped_dir`, `iter_py_files`, `main`, `module_to_path`, `parse_file`, `resolve_local_import`, `safe_read`, `to_rel`, `write_dot`, `write_json`, `write_md`
- **External/stdlib imports:**
  - `__future__`
  - `ast`
  - `dataclasses`
  - `json`
  - `os`
  - `pathlib`
  - `sys`
  - `typing`

### `db.py`
- **Functions:** `get_db_connection`, `init_db`
- **External/stdlib imports:**
  - `flask_sqlalchemy`
  - `sqlalchemy`
  - `sqlalchemy.orm`
  - `sqlalchemy.sql`
- **Used by:**
  - `app.py`
  - `app/__init__.py`
  - `app/services/journal.py`
  - `app/services/queries.py`

### `tester.py`
- **Classes:** `NoticeCapture`, `PostgreSQLNoticeSession`
- **Functions:** `__enter__`, `__exit__`, `__init__`, `call_function_raw_psycopg2`, `call_function_with_notices`, `call_journal_function`, `clear_notices`, `create_api_function_caller`, `create_engine_with_notices`, `example_usage`, `execute_function`, `get_notices`, `notice_handler`, `notice_receiver`, `set_notice_receiver`, `setup_notice_logging`, `test_notice_capture`
- **External/stdlib imports:**
  - `logging`
  - `psycopg2`
  - `sqlalchemy`
  - `sqlalchemy.dialects`
  - `sqlalchemy.orm`

### `wsgi.py`
- **Local imports:**
  - `app`
- **Depends on (resolved local):**
  - `app.py`

