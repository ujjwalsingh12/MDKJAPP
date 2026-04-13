import os
from pathlib import Path
from flask import Flask, request, g, send_from_directory
from config import Config
from db import init_db
from flask_cors import CORS

# Resolve the frontend dist directory.
# FRONTEND_DIST env var overrides the default (supports Docker volume mounts and
# native Windows installs equally). Relative paths are resolved from this file's
# parent so they work regardless of the working directory Flask is launched from.
_env_dist = os.environ.get('FRONTEND_DIST')
if _env_dist:
    FRONTEND_DIR = Path(_env_dist).resolve()
else:
    # Default: gold-invoicing-app/frontend/dist/ — works for both local dev and
    # native Windows installs where the repo folder is intact.
    FRONTEND_DIR = (Path(__file__).parent.parent.parent / 'frontend' / 'dist').resolve()


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    CORS(app, resources={r"/api/*": {"origins": "*"}})

    init_db(app)

    @app.before_request
    def set_active_company():
        company = request.headers.get('X-Company', 'rajsi').lower().strip()
        g.company = company if company in ('rajsi', 'mdkj') else 'rajsi'

    from app.routes.customer import customer_bp
    from app.routes.queries import queries_bp

    app.register_blueprint(customer_bp, url_prefix="/api/customers")
    app.register_blueprint(queries_bp, url_prefix="/api/queries")

    # Serve the React SPA. This catch-all MUST be registered after blueprints so
    # /api/* routes always take precedence. Any path that maps to a real file in
    # dist/ (JS, CSS, images) is served directly; everything else falls back to
    # index.html so React Router handles client-side navigation and F5 reloads work.
    @app.route('/', defaults={'path': ''})
    @app.route('/<path:path>')
    def serve_frontend(path):
        if path:
            target = FRONTEND_DIR / path
            if target.exists():
                return send_from_directory(str(FRONTEND_DIR), path)
        return send_from_directory(str(FRONTEND_DIR), 'index.html')

    return app
