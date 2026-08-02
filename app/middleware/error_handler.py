from flask import jsonify
from werkzeug.exceptions import HTTPException
from marshmallow import ValidationError as MarshmallowValidationError
from app.utils.errors import APIException

def register_error_handlers(app):
    """Register global error handlers for centralized API error format."""

    @app.errorhandler(APIException)
    def handle_api_exception(error):
        response = jsonify(error.to_dict())
        response.status_code = error.status_code
        return response

    @app.errorhandler(MarshmallowValidationError)
    def handle_marshmallow_validation_error(error):
        response = jsonify({
            "success": False,
            "message": "Input validation error",
            "errors": error.messages
        })
        response.status_code = 400
        return response

    @app.errorhandler(HTTPException)
    def handle_http_exception(error):
        response = jsonify({
            "success": False,
            "message": error.description or "HTTP Error"
        })
        response.status_code = error.code or 500
        return response

    @app.errorhandler(Exception)
    def handle_unhandled_exception(error):
        app.logger.error(f"Unhandled Exception: {str(error)}", exc_info=True)
        response = jsonify({
            "success": False,
            "message": f"Internal Server Error: {str(error)}"
        })
        response.status_code = 500
        return response
