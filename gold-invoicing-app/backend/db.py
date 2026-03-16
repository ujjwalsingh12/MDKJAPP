from sqlalchemy import create_engine

COMPANY_ENGINES = {}

def init_db(app):
    global COMPANY_ENGINES
    for company, url_key in [('rajsi', 'DATABASE_URL_RAJSI'), ('mdkj', 'DATABASE_URL_MDKJ')]:
        url = app.config.get(url_key)
        if not url:
            raise RuntimeError(f"Missing config key: {url_key}")
        COMPANY_ENGINES[company] = create_engine(url, pool_pre_ping=True)

def get_db_connection(company='rajsi'):
    if company not in COMPANY_ENGINES:
        raise ValueError(f"Unknown company: {company!r}")
    return COMPANY_ENGINES[company].connect()
