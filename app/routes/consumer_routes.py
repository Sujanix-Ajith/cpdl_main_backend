from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.middleware.auth import role_required
from app.models.user import UserRole
from app.services.consumer_service import ConsumerService
from app.schemas.consumer_schema import ConsumerUpdateSchema, ConsumerCreateSchema
from app.utils.errors import ValidationError

consumer_bp = Blueprint('consumer', __name__, url_prefix='/api/consumer')
consumer_service = ConsumerService()
create_schema = ConsumerCreateSchema()
update_schema = ConsumerUpdateSchema()

@consumer_bp.route('/upload', methods=['POST'])
@jwt_required()
@role_required(UserRole.ADMIN, UserRole.SUPERVISOR)
def upload_consumer_master():
    if 'file' not in request.files:
        raise ValidationError("No file provided in request. Please send a file under key 'file'")

    file = request.files['file']
    if file.filename == '':
        raise ValidationError("No file selected for upload")

    result = consumer_service.process_file_upload(file)
    return jsonify(result), 200

@consumer_bp.route('/master', methods=['GET'])
@jwt_required(optional=True)
def get_consumer_master():
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 20, type=int)
    search = request.args.get('search') or request.args.get('q') or request.args.get('query')
    status = request.args.get('status', None, type=str)
    tariff_category = request.args.get('tariff_category', None, type=str)

    result = consumer_service.get_consumer_master(page, per_page, search, status, tariff_category)
    return jsonify(result), 200

@consumer_bp.route('', methods=['POST'])
@jwt_required()
@role_required(UserRole.ADMIN, UserRole.SUPERVISOR)
def create_consumer():
    data = request.get_json() or {}
    errors = create_schema.validate(data)
    if errors:
        raise ValidationError("Invalid consumer creation data", errors=errors)

    result = consumer_service.create_consumer(data)
    return jsonify(result), 201

@consumer_bp.route('/<consumer_no>', methods=['GET'])
@jwt_required(optional=True)
def get_consumer(consumer_no):
    result = consumer_service.get_consumer_by_no(consumer_no)
    return jsonify(result), 200

@consumer_bp.route('/<consumer_no>', methods=['PUT'])
@jwt_required()
@role_required(UserRole.ADMIN, UserRole.SUPERVISOR)
def update_consumer(consumer_no):
    data = request.get_json() or {}
    errors = update_schema.validate(data)
    if errors:
        raise ValidationError("Invalid consumer update data", errors=errors)

    result = consumer_service.update_consumer(consumer_no, data)
    return jsonify(result), 200

@consumer_bp.route('/<consumer_no>', methods=['DELETE'])
@jwt_required()
@role_required(UserRole.ADMIN)
def delete_consumer(consumer_no):
    result = consumer_service.delete_consumer(consumer_no)
    return jsonify(result), 200
