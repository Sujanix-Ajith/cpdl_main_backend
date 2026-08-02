from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from app.services.auth_service import AuthService
from app.schemas.auth_schema import LoginSchema
from app.utils.errors import ValidationError

auth_bp = Blueprint('auth', __name__, url_prefix='/api/auth')
auth_service = AuthService()
login_schema = LoginSchema()

@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json() or {}
    errors = login_schema.validate(data)
    if errors:
        raise ValidationError("Invalid input payload", errors=errors)

    result = auth_service.login(data['username'], data['password'])
    return jsonify(result), 200

@auth_bp.route('/logout', methods=['POST'])
@jwt_required()
def logout():
    jti = get_jwt()["jti"]
    result = auth_service.logout(jti)
    return jsonify(result), 200

@auth_bp.route('/refresh', methods=['POST'])
@jwt_required(refresh=True)
def refresh():
    current_user_id = get_jwt_identity()
    result = auth_service.refresh(current_user_id)
    return jsonify(result), 200

@auth_bp.route('/me', methods=['GET'])
@jwt_required()
def get_me():
    current_user_id = get_jwt_identity()
    result = auth_service.get_current_user(current_user_id)
    return jsonify(result), 200
