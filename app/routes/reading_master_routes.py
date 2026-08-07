from datetime import datetime
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.extensions import db
from app.models.reading_master import ReadingMaster
from app.models.consumer import ConsumerMaster
from app.models.meter_reader import MeterReader

reading_master_bp = Blueprint('reading_master', __name__)

def _get_val(data, *keys, default=None):
    """Utility to retrieve a value from dictionary checking multiple key aliases."""
    for k in keys:
        if k in data and data[k] is not None:
            return str(data[k]).strip()
    return default

def _map_payload_to_reading_master(item):
    """
    Maps incoming dictionary item to a ReadingMaster instance with field fallback support.
    """
    if not isinstance(item, dict):
        return None

    uid_no = _get_val(item, 'uid_no', 'uidNo', 'consumer_no', 'consumerNo')
    mr_id = _get_val(item, 'mr_id', 'mrId', 'meter_reader_id', 'meterReaderId')

    # Optional auto-enrichment from ConsumerMaster if consumer info is missing
    consumer_obj = None
    if uid_no:
        consumer_obj = ConsumerMaster.query.filter(
            (ConsumerMaster.uid_no == uid_no) | (ConsumerMaster.consumer_no == uid_no)
        ).first()

    mr_obj = None
    if mr_id:
        mr_obj = MeterReader.query.filter_by(mr_id=mr_id).first()

    consumername = _get_val(item, 'consumername', 'consumerName', 'consumer_name', 'name')
    if not consumername and consumer_obj:
        consumername = consumer_obj.consumer_name

    meter_no = _get_val(item, 'meter_no', 'meterNo')
    if not meter_no and consumer_obj:
        meter_no = consumer_obj.meter_no

    bill_cycle = _get_val(item, 'bill_cycle', 'billCycle', 'cycle')
    if not bill_cycle and consumer_obj:
        bill_cycle = consumer_obj.bill_cycle

    division = _get_val(item, 'division', 'div')
    if not division and consumer_obj:
        division = consumer_obj.division

    subdivision = _get_val(item, 'subdivision', 'subDivision', 'sub_division', 'subdiv')
    if not subdivision and consumer_obj:
        subdivision = consumer_obj.subdivision

    group = _get_val(item, 'group', 'group_code', 'groupCode')
    if not group and consumer_obj:
        group = consumer_obj.group_code

    groupledger = _get_val(item, 'groupledger', 'groupLedger', 'group_ledger')
    if not groupledger and consumer_obj:
        groupledger = consumer_obj.group_ledger

    ledger = _get_val(item, 'ledger')
    if not ledger and consumer_obj:
        ledger = consumer_obj.ledger

    sector = _get_val(item, 'sector')
    if not sector and consumer_obj:
        sector = consumer_obj.sector

    village_city = _get_val(item, 'village_city', 'villageCity', 'city')
    if not village_city and consumer_obj:
        village_city = consumer_obj.village_city

    houseno = _get_val(item, 'houseno', 'house_no', 'houseNo')
    if not houseno and consumer_obj:
        houseno = consumer_obj.house_no

    category = _get_val(item, 'category', 'tariff_category', 'tariffCategory')
    if not category and consumer_obj:
        category = consumer_obj.tariff_category

    mobile_no = _get_val(item, 'mobile_no', 'mobileNo', 'mobile')
    if not mobile_no and consumer_obj:
        mobile_no = consumer_obj.mobile_no

    agency = _get_val(item, 'agency', 'agency_name', 'agencyName')
    if not agency and consumer_obj:
        agency = getattr(consumer_obj, 'agency', None)

    mr_name = _get_val(item, 'mr_name', 'mrName', 'meter_reader_name')
    if not mr_name and mr_obj:
        mr_name = mr_obj.mr_name

    mr_mobile_no = _get_val(item, 'mr_mobile_no', 'mrMobileNo', 'mr_mobile')
    if not mr_mobile_no and mr_obj:
        mr_mobile_no = mr_obj.mobile_no

    contracted_load = _get_val(item, 'contracted_load', 'contractedLoad', 'contracted_load_kw')
    if not contracted_load and consumer_obj:
        contracted_load = getattr(consumer_obj, 'contracted_load', None) or getattr(consumer_obj, 'contracted_load_kw', None)

    days_billed = _get_val(item, 'days_billed', 'daysBilled', 'days')
    if not days_billed and consumer_obj:
        days_billed = getattr(consumer_obj, 'days_billed', None)

    fixed_charges = _get_val(item, 'fixed_charges', 'fixedCharges', 'fixed_charge', 'fixedCharge')
    if not fixed_charges and consumer_obj:
        fixed_charges = getattr(consumer_obj, 'fixed_charges', None) or getattr(consumer_obj, 'fixed_charge', None)

    consumption_charges = _get_val(item, 'consumption_charges', 'consumptionCharges')
    if not consumption_charges and consumer_obj:
        consumption_charges = getattr(consumer_obj, 'consumption_charges', None)

    fppca = _get_val(item, 'fppca', 'fppca_rate', 'fppcaRate')
    if not fppca and consumer_obj:
        fppca = getattr(consumer_obj, 'fppca', None) or getattr(consumer_obj, 'fppca_rate', None)

    mc_tax = _get_val(item, 'mc_tax', 'mcTax')
    if not mc_tax and consumer_obj:
        mc_tax = getattr(consumer_obj, 'mc_tax', None)

    elect_duty = _get_val(item, 'elect_duty', 'electDuty', 'electricity_duty_percent', 'electricityDutyPercent')
    if not elect_duty and consumer_obj:
        elect_duty = getattr(consumer_obj, 'elect_duty', None) or getattr(consumer_obj, 'electricity_duty_percent', None)

    other_charges = _get_val(item, 'other_charges', 'otherCharges')
    if not other_charges and consumer_obj:
        other_charges = getattr(consumer_obj, 'other_charges', None)

    total_bill = _get_val(item, 'total_bill', 'totalBill', 'total')
    if not total_bill and consumer_obj:
        total_bill = getattr(consumer_obj, 'total_bill', None)

    # Optionally update consumer_obj if fields are provided in item
    if consumer_obj:
        if contracted_load: consumer_obj.contracted_load = contracted_load
        if days_billed: consumer_obj.days_billed = days_billed
        if fixed_charges: consumer_obj.fixed_charges = fixed_charges
        if consumption_charges: consumer_obj.consumption_charges = consumption_charges
        if fppca: consumer_obj.fppca = fppca
        if mc_tax: consumer_obj.mc_tax = mc_tax
        if elect_duty: consumer_obj.elect_duty = elect_duty
        if other_charges: consumer_obj.other_charges = other_charges
        if total_bill: consumer_obj.total_bill = total_bill

    reading_record = ReadingMaster(
        createdatstamp=_get_val(item, 'createdatstamp', 'createdAtStamp', 'created_at_stamp', 'created_at', default=datetime.utcnow().isoformat()),
        uid_no=uid_no,
        installation_number=_get_val(item, 'installation_number', 'installationNumber', 'inst_no'),
        meter_no=meter_no,
        meter_code=_get_val(item, 'meter_code', 'meterCode'),
        group=group,
        groupledger=groupledger,
        consumername=consumername,
        mobile_no=mobile_no,
        reading_date=_get_val(item, 'reading_date', 'readingDate', 'date', default=datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S')),
        category=category,
        bill_cycle=bill_cycle,
        kvah_flag=_get_val(item, 'kvah_flag', 'kvahFlag'),
        village_city=village_city,
        billflag=_get_val(item, 'billflag', 'billFlag', 'bill_flag'),
        division=division,
        subdivision=subdivision,
        sector=sector,
        ledger=ledger,
        houseno=houseno,
        lon=_get_val(item, 'lon', 'longitude'),
        lat=_get_val(item, 'lat', 'latitude'),
        geolocation=_get_val(item, 'geolocation', 'geo_location'),
        mr_name=mr_name,
        mr_mobile_no=mr_mobile_no,
        mr_id=mr_id,
        agency=agency,
        prev_meter_code=_get_val(item, 'prev_meter_code', 'prevMeterCode'),
        prev_reading_kwh=_get_val(item, 'prev_reading_kwh', 'prevReadingKwh', 'prev_reading', 'previous_reading'),
        prev_date=_get_val(item, 'prev_date', 'prevDate'),
        flagchange=_get_val(item, 'flagchange', 'flagChange'),
        provisionalflag=_get_val(item, 'provisionalflag', 'provisionalFlag'),
        bigimage=_get_val(item, 'bigimage', 'bigImage', 'image', 'image_path'),
        kwh_scan_value=_get_val(item, 'kwh_scan_value', 'kwhScanValue', 'ocr_reading'),
        kvah_reading=_get_val(item, 'kvah_reading', 'kvahReading'),
        kvah_image=_get_val(item, 'kvah_image', 'kvahImage'),
        kva_reading=_get_val(item, 'kva_reading', 'kvaReading'),
        kvah_imp_reading=_get_val(item, 'kvah_imp_reading', 'kvahImpReading'),
        kvah_exp_reading=_get_val(item, 'kvah_exp_reading', 'kvahExpReading'),
        kvah_gen_reading=_get_val(item, 'kvah_gen_reading', 'kvahGenReading'),
        kvah_imp_image=_get_val(item, 'kvah_imp_image', 'kvahImpImage'),
        kvah_exp_image=_get_val(item, 'kvah_exp_image', 'kvahExpImage'),
        kvah_gen_image=_get_val(item, 'kvah_gen_image', 'kvahGenImage'),
        kva_image=_get_val(item, 'kva_image', 'kvaImage'),
        kw_image=_get_val(item, 'kw_image', 'kwImage'),
        kwh_image=_get_val(item, 'kwh_image', 'kwhImage'),
        kw_reading=_get_val(item, 'kw_reading', 'kwReading'),
        kwh_reading=_get_val(item, 'kwh_reading', 'kwhReading', 'current_reading', 'units'),
        reading_type=_get_val(item, 'reading_type', 'readingType', default='REGULAR'),
        validationstatus=_get_val(item, 'validationstatus', 'validationStatus', 'validation_status', default='VALIDATED'),
        connstatus=_get_val(item, 'connstatus', 'connStatus', 'conn_status', default='CONNECTED'),
        month=_get_val(item, 'month', default=datetime.utcnow().strftime('%B %Y')),
        analysis_remark=_get_val(item, 'analysis_remark', 'analysisRemark', 'remark'),
        status=_get_val(item, 'status', default='COMPLETED'),
        abnormality_status=_get_val(item, 'abnormality_status', 'abnormalityStatus', default='NORMAL'),
        solarflag=_get_val(item, 'solarflag', 'solarFlag', default='NO'),
        prev_kwh_exp=_get_val(item, 'prev_kwh_exp', 'prevKwhExp'),
        impreading=_get_val(item, 'impreading', 'impReading', 'imp_reading'),
        expreading=_get_val(item, 'expreading', 'expReading', 'exp_reading'),
        genreading=_get_val(item, 'genreading', 'genReading', 'gen_reading'),
        impimage=_get_val(item, 'impimage', 'impImage', 'imp_image'),
        expimage=_get_val(item, 'expimage', 'expImage', 'exp_image'),
        genimage=_get_val(item, 'genimage', 'genImage', 'gen_image'),
        contracted_load=contracted_load,
        days_billed=days_billed,
        fixed_charges=fixed_charges,
        consumption_charges=consumption_charges,
        fppca=fppca,
        mc_tax=mc_tax,
        elect_duty=elect_duty,
        other_charges=other_charges,
        total_bill=total_bill,
        imported_at=datetime.utcnow()
    )
    return reading_record

@reading_master_bp.route('/api/reading-master', methods=['POST'])
@reading_master_bp.route('/api/readingmaster', methods=['POST'])
@reading_master_bp.route('/api/admin/reading-master', methods=['POST'])
@reading_master_bp.route('/api/admin/readingmaster', methods=['POST'])
@reading_master_bp.route('/api/master-reading', methods=['POST'])
@reading_master_bp.route('/api/reading-master/bulk', methods=['POST'])
@jwt_required(optional=True)
def store_reading_master():
    """
    Store single or bulk reading master records in readingmaster table.
    Accepts a single JSON object or a list of objects / {"readings": [...]} payload.
    """
    try:
        raw_data = request.get_json(force=True, silent=True)
        if not raw_data:
            return jsonify({
                "success": False,
                "message": "Invalid or empty JSON body provided"
            }), 400

        items_to_process = []
        if isinstance(raw_data, list):
            items_to_process = raw_data
        elif isinstance(raw_data, dict):
            if 'readings' in raw_data and isinstance(raw_data['readings'], list):
                items_to_process = raw_data['readings']
            elif 'data' in raw_data and isinstance(raw_data['data'], list):
                items_to_process = raw_data['data']
            elif 'items' in raw_data and isinstance(raw_data['items'], list):
                items_to_process = raw_data['items']
            else:
                items_to_process = [raw_data]

        saved_records = []
        for item in items_to_process:
            record = _map_payload_to_reading_master(item)
            if record:
                db.session.add(record)
                saved_records.append(record)

        db.session.commit()

        return jsonify({
            "success": True,
            "message": f"Successfully stored {len(saved_records)} reading master record(s) in readingmaster table.",
            "count": len(saved_records),
            "data": [r.to_dict() for r in saved_records]
        }), 201

    except Exception as e:
        db.session.rollback()
        return jsonify({
            "success": False,
            "message": f"Failed to store reading master data: {str(e)}"
        }), 500

@reading_master_bp.route('/api/reading-master', methods=['GET'])
@reading_master_bp.route('/api/readingmaster', methods=['GET'])
@reading_master_bp.route('/api/admin/reading-master', methods=['GET'])
@reading_master_bp.route('/api/admin/readingmaster', methods=['GET'])
@reading_master_bp.route('/api/master-reading', methods=['GET'])
@jwt_required(optional=True)
def get_reading_master_list():
    """
    Retrieve stored reading master records with optional filters and pagination.
    """
    try:
        query = ReadingMaster.query

        uid_no = request.args.get('uid_no', type=str) or request.args.get('consumer_no', type=str)
        mr_id = request.args.get('mr_id', type=str)
        bill_cycle = request.args.get('bill_cycle', type=str)
        division = request.args.get('division', type=str)
        subdivision = request.args.get('subdivision', type=str)
        group = request.args.get('group', type=str) or request.args.get('group_code', type=str)
        ledger = request.args.get('ledger', type=str)
        status = request.args.get('status', type=str)

        if uid_no and uid_no.strip():
            query = query.filter(ReadingMaster.uid_no.ilike(f"%{uid_no.strip()}%"))
        if mr_id and mr_id.strip():
            query = query.filter(ReadingMaster.mr_id.ilike(f"%{mr_id.strip()}%"))
        if bill_cycle and bill_cycle.strip():
            query = query.filter(ReadingMaster.bill_cycle.ilike(f"%{bill_cycle.strip()}%"))
        if division and division.strip():
            query = query.filter(ReadingMaster.division.ilike(f"%{division.strip()}%"))
        if subdivision and subdivision.strip():
            query = query.filter(ReadingMaster.subdivision.ilike(f"%{subdivision.strip()}%"))
        if group and group.strip():
            query = query.filter(ReadingMaster.group.ilike(f"%{group.strip()}%"))
        if ledger and ledger.strip():
            query = query.filter(ReadingMaster.ledger.ilike(f"%{ledger.strip()}%"))
        if status and status.strip():
            query = query.filter(ReadingMaster.status.ilike(f"%{status.strip()}%"))

        query = query.order_by(ReadingMaster.id.desc())

        page = request.args.get('page', default=1, type=int)
        per_page = request.args.get('per_page', type=int) or request.args.get('limit', default=100, type=int)

        pagination = query.paginate(page=page, per_page=per_page, error_out=False)

        return jsonify({
            "success": True,
            "total": pagination.total,
            "page": pagination.page,
            "per_page": pagination.per_page,
            "pages": pagination.pages,
            "data": [r.to_dict() for r in pagination.items]
        }), 200

    except Exception as e:
        return jsonify({
            "success": False,
            "message": f"Error fetching reading master list: {str(e)}"
        }), 500

@reading_master_bp.route('/api/reading-master/<int:record_id>', methods=['GET'])
@reading_master_bp.route('/api/readingmaster/<int:record_id>', methods=['GET'])
@reading_master_bp.route('/api/admin/reading-master/<int:record_id>', methods=['GET'])
@jwt_required(optional=True)
def get_reading_master_by_id(record_id):
    """
    Get a single reading master record by its ID.
    """
    record = ReadingMaster.query.get(record_id)
    if not record:
        return jsonify({
            "success": False,
            "message": f"ReadingMaster record with ID {record_id} not found"
        }), 404
    return jsonify({
        "success": True,
        "data": record.to_dict()
    }), 200

@reading_master_bp.route('/api/reading-master/<int:record_id>', methods=['DELETE'])
@reading_master_bp.route('/api/readingmaster/<int:record_id>', methods=['DELETE'])
@reading_master_bp.route('/api/admin/reading-master/<int:record_id>', methods=['DELETE'])
@jwt_required(optional=True)
def delete_reading_master_by_id(record_id):
    """
    Delete a single reading master record by ID.
    """
    try:
        record = ReadingMaster.query.get(record_id)
        if not record:
            return jsonify({
                "success": False,
                "message": f"ReadingMaster record with ID {record_id} not found"
            }), 404
        db.session.delete(record)
        db.session.commit()
        return jsonify({
            "success": True,
            "message": f"ReadingMaster record {record_id} deleted successfully"
        }), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({
            "success": False,
            "message": f"Failed to delete reading master record: {str(e)}"
        }), 500

@reading_master_bp.route('/api/reading-master/clear', methods=['POST', 'DELETE'])
@reading_master_bp.route('/api/readingmaster/clear', methods=['POST', 'DELETE'])
@jwt_required(optional=True)
def clear_all_reading_master():
    """
    Clear all reading master records.
    """
    try:
        num_rows = ReadingMaster.query.delete()
        db.session.commit()
        return jsonify({
            "success": True,
            "message": f"Cleared all {num_rows} reading master records"
        }), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({
            "success": False,
            "message": f"Failed to clear reading master records: {str(e)}"
        }), 500
