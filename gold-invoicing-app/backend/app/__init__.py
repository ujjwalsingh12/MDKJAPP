from flask import Flask, request, g
from config import Config
from db import init_db
from flask_cors import CORS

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

    @app.route("/")
    def home():
        return {"message": "Flask + PostgreSQL app running successfully."}

    return app
