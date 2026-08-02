import os
from flask import Blueprint, request, jsonify, send_from_directory, current_app
from flask_jwt_extended import jwt_required, get_jwt
from app.services.billing_service import BillingService
from app.schemas.bill_schema import BillGenerateRequestSchema
from app.utils.errors import ValidationError, NotFoundError

billing_bp = Blueprint('billing', __name__, url_prefix='/api/billing')
billing_service = BillingService()
generate_request_schema = BillGenerateRequestSchema()

@billing_bp.route('/generate', methods=['POST'])
@jwt_required()
def generate_bill():
    data = request.get_json() or {}
    errors = generate_request_schema.validate(data)
    if errors:
        raise ValidationError("Invalid billing generate request payload", errors=errors)

    claims = get_jwt()
    username = claims.get("username", "SYSTEM")

    result = billing_service.generate_bill_for_consumer(data, username=username)
    return jsonify(result), 201

@billing_bp.route('/<bill_number>', methods=['GET'])
@jwt_required()
def get_bill(bill_number):
    result = billing_service.get_bill_by_number(bill_number)
    return jsonify(result), 200

@billing_bp.route('/consumer/<consumer_no>', methods=['GET'])
@jwt_required()
def get_consumer_bills(consumer_no):
    result = billing_service.get_bills_by_consumer(consumer_no)
    return jsonify(result), 200

@billing_bp.route('/electricity-bill', methods=['GET'])
@jwt_required()
def list_electricity_bills():
    consumer_no = request.args.get('consumer_no')
    bill_no = request.args.get('bill_no')
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 20, type=int)
    result = billing_service.list_electricity_bills(consumer_no=consumer_no, bill_no=bill_no, page=page, per_page=per_page)
    return jsonify(result), 200

@billing_bp.route('/electricity-bill', methods=['POST'])
@jwt_required()
def create_electricity_bill():
    data = request.get_json() or {}
    result = billing_service.create_electricity_bill_record(data)
    return jsonify(result), 201

@billing_bp.route('/electricity-bill/<int:bill_id>', methods=['GET'])
@jwt_required()
def get_electricity_bill_by_id(bill_id):
    result = billing_service.get_electricity_bill_by_id(bill_id)
    return jsonify(result), 200

@billing_bp.route('/pdf/<bill_number>', methods=['GET'])
def download_bill_pdf(bill_number):
    filename = f"{bill_number}.pdf"
    folder = current_app.config["GENERATED_BILLS_FOLDER"]
    filepath = os.path.join(folder, filename)
    if not os.path.exists(filepath):
        raise NotFoundError(f"PDF for bill '{bill_number}' not found")
    return send_from_directory(folder, filename, as_attachment=False)
