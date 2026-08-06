import os
from dotenv import load_dotenv
from flask import Flask, jsonify

load_dotenv()
from app.config.config import config_by_name
from app.extensions import db, jwt, ma, cors
from app.middleware.error_handler import register_error_handlers
from app.utils.seed import seed_database

def create_app(config_name: str = 'development') -> Flask:
    """Application Factory for Flask Backend."""
    app = Flask(__name__)
    
    # Load environment configuration
    env = os.environ.get('FLASK_ENV', config_name)
    app.config.from_object(config_by_name.get(env, config_by_name['default']))

    # Ensure required upload and bill output directories exist
    os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
    os.makedirs(app.config['GENERATED_BILLS_FOLDER'], exist_ok=True)

    # Initialize Extensions
    db.init_app(app)
    jwt.init_app(app)
    ma.init_app(app)
    cors.init_app(app, resources={r"/*": {"origins": "*"}})

    # Register Error Handlers
    register_error_handlers(app)

    # Register Blueprints
    from app.routes.auth_routes import auth_bp
    from app.routes.consumer_routes import consumer_bp
    from app.routes.meter_reading_routes import meter_reading_bp
    from app.routes.billing_routes import billing_bp
    from app.routes.report_routes import report_bp
    from app.routes.mr_assignment_routes import mr_assignment_bp
    from app.routes.meter_reader_routes import meter_reader_bp
    from app.routes.reading_master_routes import reading_master_bp

    app.register_blueprint(auth_bp)
    app.register_blueprint(consumer_bp)
    app.register_blueprint(meter_reading_bp)
    app.register_blueprint(billing_bp)
    app.register_blueprint(report_bp)
    app.register_blueprint(mr_assignment_bp)
    app.register_blueprint(meter_reader_bp)
    app.register_blueprint(reading_master_bp)

    # Health check route
    @app.route('/api/health', methods=['GET'])
    def health_check():
        return jsonify({
            "status": "healthy",
            "service": "Electricity Billing Application API",
            "version": "1.0.0"
        }), 200

    # Explicit Database Reseed Endpoint
    @app.route('/api/seed', methods=['GET', 'POST'])
    @app.route('/api/reseed', methods=['GET', 'POST'])
    @app.route('/api/db/reseed', methods=['GET', 'POST'])
    def reseed_endpoint():
        try:
            with app.app_context():
                seed_database()
            return jsonify({
                "status": "success",
                "message": "SQL Database reseeded successfully with all 9 CPDL consumers and complete attributes."
            }), 200
        except Exception as e:
            return jsonify({
                "status": "error",
                "message": str(e)
            }), 500

    # OpenAPI / Swagger Specification Endpoint
    @app.route('/api/swagger.json', methods=['GET'])
    def swagger_spec():
        import json
        spec_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'src', 'openapi.json')
        if os.path.exists(spec_path):
            with open(spec_path, 'r', encoding='utf-8') as f:
                data = json.load(f)
            return jsonify(data), 200
        return jsonify({"error": "openapi.json not found"}), 404

    # Interactive Swagger UI Documentation Routes
    @app.route('/apidocs', methods=['GET'])
    @app.route('/apidocs/', methods=['GET'])
    @app.route('/swagger', methods=['GET'])
    @app.route('/docs', methods=['GET'])
    @app.route('/api/docs', methods=['GET'])
    def swagger_ui():
        return '''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Electricity Billing System API - Swagger UI</title>
  <link rel="stylesheet" type="text/css" href="https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.11.0/swagger-ui.min.css" />
  <style>
    html { box-sizing: border-box; overflow-y: scroll; }
    *, *:before, *:after { box-sizing: inherit; }
    body { margin: 0; background: #fafafa; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.11.0/swagger-ui-bundle.min.js"></script>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.11.0/swagger-ui-standalone-preset.min.js"></script>
  <script>
    window.onload = function() {
      const ui = SwaggerUIBundle({
        url: "/api/swagger.json",
        dom_id: '#swagger-ui',
        deepLinking: true,
        presets: [
          SwaggerUIBundle.presets.apis,
          SwaggerUIStandalonePreset
        ],
        plugins: [
          SwaggerUIBundle.plugins.DownloadUrl
        ],
        layout: "StandaloneLayout"
      });
      window.ui = ui;
    };
  </script>
</body>
</html>''', 200, {'Content-Type': 'text/html'}

    # Attempt Flasgger integration if available
    try:
        import json
        from flasgger import Swagger
        spec_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'src', 'openapi.json')
        if os.path.exists(spec_path):
            with open(spec_path, 'r', encoding='utf-8') as f:
                swagger_template = json.load(f)
            Swagger(app, template=swagger_template)
    except Exception as ex:
        pass

    # Auto-create tables & seed database on app initialization
    with app.app_context():
        db.create_all()
        from app.utils.migration import run_auto_migrations
        run_auto_migrations(app)
        seed_database()

    return app
