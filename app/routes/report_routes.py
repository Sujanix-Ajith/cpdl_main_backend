from datetime import datetime
from flask import Blueprint, request, jsonify, Response
from flask_jwt_extended import jwt_required
from app.services.report_service import ReportService
from app.models.consumer import ConsumerMaster
from app.models.mr_assignment import MRAssignment
from app.models.bill import BillHeader, BillDetail

report_bp = Blueprint('report', __name__)

report_service = ReportService()

@report_bp.route('/api/reports/daily', methods=['GET'])
@report_bp.route('/reports/daily', methods=['GET'])
@jwt_required(optional=True)
def get_daily_reports():
    start_date = request.args.get('start_date', None)
    end_date = request.args.get('end_date', None)
    tariff_category = request.args.get('tariff_category', None, type=str)
    result = report_service.get_daily_reports(start_date, end_date, tariff_category)
    return jsonify(result), 200

@report_bp.route('/api/reports/monthly', methods=['GET'])
@report_bp.route('/reports/monthly', methods=['GET'])
@jwt_required(optional=True)
def get_monthly_reports():
    year = request.args.get('year', None, type=int)
    tariff_category = request.args.get('tariff_category', None, type=str)
    result = report_service.get_monthly_reports(year, tariff_category)
    return jsonify(result), 200

@report_bp.route('/api/reports/consumer', methods=['GET'])
@report_bp.route('/reports/consumer', methods=['GET'])
@jwt_required(optional=True)
def get_consumer_reports():
    consumer_no = request.args.get('consumer_no', None, type=str)
    tariff_category = request.args.get('tariff_category', None, type=str)
    result = report_service.get_consumer_reports(consumer_no, tariff_category)
    return jsonify(result), 200

@report_bp.route('/api/reports/<report_key>/export', methods=['GET'])
@report_bp.route('/reports/<report_key>/export', methods=['GET'])
@jwt_required(optional=True)
def export_report_csv(report_key):
    bill_cycle = request.args.get('bill_cycle')
    agency = request.args.get('agency')
    division = request.args.get('division')
    subdivision = request.args.get('subdivision') or request.args.get('sub_division')
    group_code = request.args.get('group_code') or request.args.get('group')

    query = ConsumerMaster.query
    if bill_cycle:
        query = query.filter(ConsumerMaster.bill_cycle.ilike(bill_cycle.strip()))
    if agency:
        query = query.filter(ConsumerMaster.agency.ilike(agency.strip()))
    if division:
        query = query.filter(ConsumerMaster.division.ilike(division.strip()))
    if subdivision:
        query = query.filter(ConsumerMaster.subdivision.ilike(subdivision.strip()))
    if group_code:
        query = query.filter(
            (ConsumerMaster.group_code.ilike(group_code.strip())) |
            (ConsumerMaster.group_ledger.ilike(group_code.strip()))
        )

    consumers = query.all()
    assignments = MRAssignment.query.filter_by(is_active=True).all()
    assigned_map = {a.uid_no: a for a in assignments}

    def escape_csv(val):
        if val is None:
            return '""'
        s = str(val).replace('"', '""')
        return f'"{s}"'

    enriched = []
    for c in consumers:
        a = assigned_map.get(c.uid_no)
        b_status = getattr(a, 'billing_status', 'PENDING') if a else "PENDING"
        enriched.append({
            "uid_no": c.uid_no,
            "consumer_no": c.consumer_no or c.uid_no,
            "consumer_name": c.consumer_name,
            "meter_no": c.meter_no,
            "house_no": c.house_no or "",
            "address": c.address or f"House {c.house_no or ''}",
            "mobile_no": c.mobile_no or "9876543210",
            "agency": c.agency or "Sujanix",
            "bill_cycle": c.bill_cycle or "C7",
            "division": c.division or "1",
            "subdivision": c.subdivision or "1",
            "group_code": c.group_code or "Group-1",
            "ledger": c.ledger or "2248",
            "tariff_category": c.tariff_category or "LTDS-II",
            "billing_status": b_status,
            "is_assigned": a is not None,
            "assigned_mr_id": a.mr_id if a else "Unassigned",
            "meter_code": getattr(c, 'meter_code', 'OK - Normal Reading(Z)')
        })

    if report_key == "reader-allocation":
        headers = ["Reader", "Agency", "Groups", "Ledgers", "Ledger Count", "Consumers Allocated", "Reading Completed", "Reading Pending", "% Read"]
        reader_map = {}
        for item in enriched:
            r_id = item["assigned_mr_id"]
            if r_id not in reader_map:
                reader_map[r_id] = []
            reader_map[r_id].append(item)

        rows = []
        for r_id, items in reader_map.items():
            tot = len(items)
            comp = len([x for x in items if x["billing_status"] == "COMPLETED"])
            pend = tot - comp
            pct = f"{(comp / tot * 100):.1f}%" if tot > 0 else "0%"
            grps = "; ".join(list({x["group_code"] for x in items}))
            ldgs = list({x["ledger"] for x in items})
            rows.append([r_id, "Sujanix", grps or "Group-1", "; ".join(ldgs) or "2248", len(ldgs), tot, comp, pend, pct])
        csv_body = "\n".join([",".join([escape_csv(h) for h in headers])] + [",".join([escape_csv(v) for v in r]) for r in rows])

    elif report_key == "unallocated-consumers":
        headers = ["Consumer No.", "Name", "Meter No.", "House No.", "Address", "Mobile", "Agency", "Cycle", "Division", "Sub-Division", "Group", "Ledger", "Tariff", "Reading Status", "Meter Code"]
        unalloc = [x for x in enriched if not x["is_assigned"]]
        rows = [[x["uid_no"], x["consumer_name"], x["meter_no"], x["house_no"], x["address"], x["mobile_no"], x["agency"], x["bill_cycle"], x["division"], x["subdivision"], x["group_code"], x["ledger"], x["tariff_category"], x["billing_status"], x["meter_code"]] for x in unalloc]
        csv_body = "\n".join([",".join([escape_csv(h) for h in headers])] + [",".join([escape_csv(v) for v in r]) for r in rows])

    else:
        headers = ["Consumer No.", "Name", "Meter No.", "House No.", "Address", "Mobile", "Agency", "Cycle", "Division", "Sub-Division", "Group", "Ledger", "Tariff", "Reading Status", "Meter Code", "Meter Reader"]
        rows = [[x["uid_no"], x["consumer_name"], x["meter_no"], x["house_no"], x["address"], x["mobile_no"], x["agency"], x["bill_cycle"], x["division"], x["subdivision"], x["group_code"], x["ledger"], x["tariff_category"], x["billing_status"], x["meter_code"], x["assigned_mr_id"]] for x in enriched]
        csv_body = "\n".join([",".join([escape_csv(h) for h in headers])] + [",".join([escape_csv(v) for v in r]) for r in rows])

    date_str = datetime.utcnow().strftime("%Y-%m-%d")
    filename = f"cpdl-{report_key}_{date_str}.csv"

    return Response(
        csv_body,
        mimetype="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'}
    )

