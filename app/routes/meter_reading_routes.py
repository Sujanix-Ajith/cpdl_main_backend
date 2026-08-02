from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt
from app.services.meter_reading_service import MeterReadingService
from app.schemas.meter_reading_schema import MeterReadingCreateSchema
from app.utils.errors import ValidationError

meter_reading_bp = Blueprint('meter_reading', __name__, url_prefix='/api/meter-reading')
reading_service = MeterReadingService()
create_schema = MeterReadingCreateSchema()

@meter_reading_bp.route('', methods=['POST'])
@jwt_required()
def record_meter_reading():
    data = request.get_json() or {}
    errors = create_schema.validate(data)
    if errors:
        raise ValidationError("Invalid meter reading input data", errors=errors)

    claims = get_jwt()
    username = claims.get("username", "SYSTEM")

    result = reading_service.record_reading(data, username=username)
    return jsonify(result), 201

@meter_reading_bp.route('/<consumer_no>', methods=['GET'])
@jwt_required()
def get_meter_readings(consumer_no):
    result = reading_service.get_readings_for_consumer(consumer_no)
    return jsonify(result), 200
