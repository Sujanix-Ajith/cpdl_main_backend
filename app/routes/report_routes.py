from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.services.report_service import ReportService

report_bp = Blueprint('report', __name__, url_prefix='/api/reports')
report_service = ReportService()

@report_bp.route('/daily', methods=['GET'])
@jwt_required()
def get_daily_reports():
    start_date = request.args.get('start_date', None)
    end_date = request.args.get('end_date', None)
    tariff_category = request.args.get('tariff_category', None, type=str)
    result = report_service.get_daily_reports(start_date, end_date, tariff_category)
    return jsonify(result), 200

@report_bp.route('/monthly', methods=['GET'])
@jwt_required()
def get_monthly_reports():
    year = request.args.get('year', None, type=int)
    tariff_category = request.args.get('tariff_category', None, type=str)
    result = report_service.get_monthly_reports(year, tariff_category)
    return jsonify(result), 200

@report_bp.route('/consumer', methods=['GET'])
@jwt_required()
def get_consumer_reports():
    consumer_no = request.args.get('consumer_no', None, type=str)
    tariff_category = request.args.get('tariff_category', None, type=str)
    result = report_service.get_consumer_reports(consumer_no, tariff_category)
    return jsonify(result), 200
