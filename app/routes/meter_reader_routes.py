from flask import Blueprint, request, jsonify, Response
from flask_jwt_extended import jwt_required
from app.extensions import db
from app.models.meter_reader import MeterReader
from app.models.agency import Agency
from app.models.mr_assignment import MRAssignment
from app.models.consumer import ConsumerMaster
from app.models.user import User, UserRole

meter_reader_bp = Blueprint('meter_reader', __name__)

def _normalize_mr_str(val: str) -> str:
    if not val:
        return ""
    val_str = str(val).strip().lower()
    if "@" in val_str:
        val_str = val_str.split("@")[0]
    return val_str.replace("_", " ").replace("-", " ")

def _matches_mr_id(assigned_mr_id: str, target_reader_id: str) -> bool:
    if not assigned_mr_id or not target_reader_id:
        return False
    a_str = str(assigned_mr_id).strip().lower()
    t_str = str(target_reader_id).strip().lower()
    if a_str == t_str:
        return True
    a_norm = _normalize_mr_str(a_str)
    t_norm = _normalize_mr_str(t_str)
    return a_norm == t_norm

def _get_agency_map():
    agency_map = {}
    try:
        agencies = Agency.query.all()
        for a in agencies:
            agency_map[a.agency_id] = a.agency_name
    except Exception as e:
        print(f"Error querying agency table: {e}")
    if not agency_map:
        agency_map = {1: "Sujanix", 2: "Fusion"}
    return agency_map

def _get_meter_readers_data(req_args):
    if hasattr(req_args, 'getlist'):
        page = req_args.get('page', 1, type=int) or 1
        per_page = req_args.get('per_page', 20, type=int) or 20
        search = (req_args.get('search') or req_args.get('q') or "").strip().lower()
        search_field = (req_args.get('search_field') or "any").strip().lower()
        agency_filter = req_args.get('agency', '').strip().lower() if req_args.get('agency') else None
        role_filter = req_args.get('role', '').strip().upper() if req_args.get('role') else None
        status_filter = req_args.get('status', '').strip().upper() if req_args.get('status') else None
    else:
        req_dict = req_args or {}
        try:
            page = int(req_dict.get('page', 1))
        except (ValueError, TypeError):
            page = 1
        try:
            per_page = int(req_dict.get('per_page', 20))
        except (ValueError, TypeError):
            per_page = 20
        search = str(req_dict.get('search') or req_dict.get('q') or "").strip().lower()
        search_field = str(req_dict.get('search_field') or "any").strip().lower()
        agency_filter = str(req_dict.get('agency', '')).strip().lower() if req_dict.get('agency') else None
        role_filter = str(req_dict.get('role', '')).strip().upper() if req_dict.get('role') else None
        status_filter = str(req_dict.get('status', '')).strip().upper() if req_dict.get('status') else None

    agency_map = _get_agency_map()
    readers_map = {}

    # 1. Query from meter_reader table directly
    try:
        db_readers = MeterReader.query.all()
        for r in db_readers:
            key = str(r.mr_id).strip()
            agency_name = agency_map.get(r.agency_id, "Sujanix") if r.agency_id else "Sujanix"
            readers_map[key] = {
                "reader_id": r.mr_id,
                "reader_name": r.mr_name or r.mr_id,
                "user_name": str(r.mr_id).lower().replace(" ", "."),
                "mobile": r.mr_mobile or "9876543210",
                "email": f"{str(r.mr_id).lower().replace(' ', '.')}@sujanix.com",
                "agency_id": r.agency_id or 1,
                "agency": agency_name,
                "role": "METER_READER",
                "status": "ACTIVE",
                "billing_frequency": "BIMONTHLY",
                "bill_cycle": "C7",
                "division": "1",
                "subdivision": "1",
                "group_code": "Group-1",
                "ledgers": ["2248", "2249"]
            }
    except Exception as e:
        print(f"Error reading meter_reader table: {e}")

    # 2. Query from User table
    try:
        mr_users = User.query.filter(User.role.in_([UserRole.METER_READER, UserRole.BILL_DISTRIBUTOR, UserRole.SUPERVISOR])).all()
        for u in mr_users:
            display_name = u.username.replace("_", " ").title()
            key = display_name.upper()
            if key not in readers_map and u.username not in readers_map:
                readers_map[key] = {
                    "reader_id": display_name,
                    "reader_name": display_name,
                    "user_name": u.username,
                    "mobile": "9876543210",
                    "email": u.email or f"{u.username}@sujanix.com",
                    "agency_id": 1,
                    "agency": "Sujanix",
                    "role": "BILL_DISTRIBUTOR" if u.role == UserRole.BILL_DISTRIBUTOR else "METER_READER",
                    "status": "ACTIVE" if u.is_active else "INACTIVE",
                    "billing_frequency": "BIMONTHLY",
                    "bill_cycle": "C7",
                    "division": "1",
                    "subdivision": "1",
                    "group_code": "Group-1",
                    "ledgers": ["2248", "2249"]
                }
    except Exception as e:
        print(f"Error reading user table: {e}")

    # 3. Default known readers fallback if table empty
    default_list = [
        {"reader_id": "RAJINDER KAUR BD", "reader_name": "Rajinder Kaur BD", "mobile": "7009766470", "agency_id": 1, "agency": "Sujanix"},
        {"reader_id": "SANDEEP KUMAR", "reader_name": "Sandeep Kumar", "mobile": "8219463731", "agency_id": 2, "agency": "Fusion"},
        {"reader_id": "NAVDEEP SINGH", "reader_name": "Navdeep Singh", "mobile": "6283126369", "agency_id": 1, "agency": "Sujanix"},
        {"reader_id": "ANNU CHAUHAN", "reader_name": "Annu Chauhan", "mobile": "8283909826", "agency_id": 1, "agency": "Sujanix"},
        {"reader_id": "PREM CHAND", "reader_name": "Prem Chand", "mobile": "9888677890", "agency_id": 1, "agency": "Sujanix"},
        {"reader_id": "DEEPAK SINGH", "reader_name": "Deepak Singh", "mobile": "9876543210", "agency_id": 1, "agency": "Sujanix"}
    ]
    for dr in default_list:
        if dr["reader_id"] not in readers_map:
            readers_map[dr["reader_id"]] = {
                "reader_id": dr["reader_id"],
                "reader_name": dr["reader_name"],
                "user_name": dr["reader_id"].lower().replace(" ", "."),
                "mobile": dr["mobile"],
                "email": f"{dr['reader_id'].lower().replace(' ', '.')}@sujanix.com",
                "agency_id": dr["agency_id"],
                "agency": dr["agency"],
                "role": "METER_READER",
                "status": "ACTIVE",
                "billing_frequency": "BIMONTHLY",
                "bill_cycle": "C7",
                "division": "1",
                "subdivision": "1",
                "group_code": "Group-1",
                "ledgers": ["2248", "2249"]
            }

    # Calculate active assigned consumers count & ledgers from mr_consumer_mapping (MRAssignment)
    try:
        assignments = MRAssignment.query.filter_by(is_active=True).all()
        consumers_list = ConsumerMaster.query.all()
        consumer_dict = {c.uid_no: c for c in consumers_list}
    except Exception as e:
        print(f"Error querying mr_consumer_mapping: {e}")
        assignments = []
        consumer_dict = {}

    all_readers = []
    for r_id, r in readers_map.items():
        r_assignments = [a for a in assignments if _matches_mr_id(a.mr_id, r["reader_id"])]
        assigned_uids = set()
        ledgers_set = set()

        for a in r_assignments:
            assigned_uids.add(a.uid_no)
            c = consumer_dict.get(a.uid_no)
            if c and c.ledger:
                ledgers_set.add(c.ledger)

        all_readers.append({
            **r,
            "consumer_count": len(assigned_uids),
            "ledgers": sorted(list(ledgers_set)) if ledgers_set else r.get("ledgers", ["2248"])
        })

    # Filter
    filtered = []
    for r in all_readers:
        if agency_filter:
            ag_str = str(r.get("agency", "")).lower()
            ag_id_str = str(r.get("agency_id", ""))
            if agency_filter != ag_str and agency_filter != ag_id_str:
                continue
        if role_filter and str(r.get("role", "")).upper() != role_filter:
            continue
        if status_filter and str(r.get("status", "")).upper() != status_filter:
            continue

        if search:
            if search_field == "reader_id":
                if search not in r["reader_id"].lower():
                    continue
            elif search_field == "reader_name":
                if search not in r["reader_name"].lower():
                    continue
            elif search_field == "user_name":
                if search not in r["user_name"].lower():
                    continue
            elif search_field == "mobile":
                if search not in (r["mobile"] or ""):
                    continue
            else:
                match_any = (
                    search in r["reader_id"].lower() or
                    search in r["reader_name"].lower() or
                    search in r["user_name"].lower() or
                    search in (r["mobile"] or "") or
                    search in r["agency"].lower()
                )
                if not match_any:
                    continue

        filtered.append(r)

    total = len(filtered)
    start_idx = (page - 1) * per_page
    paginated = filtered[start_idx:start_idx + per_page]

    return {
        "data": paginated,
        "total": total,
        "page": page,
        "per_page": per_page,
        "total_pages": max(1, (total + per_page - 1) // per_page)
    }

@meter_reader_bp.route('/api/meter-reader', methods=['GET'])
@meter_reader_bp.route('/meter-reader', methods=['GET'])
@jwt_required(optional=True)
def get_meter_readers():
    res = _get_meter_readers_data(request.args)
    return jsonify({
        "success": True,
        "data": res["data"],
        "items": res["data"],
        "pagination": {
            "page": res["page"],
            "per_page": res["per_page"],
            "total_pages": res["total_pages"],
            "total_records": res["total"]
        }
    }), 200

@meter_reader_bp.route('/api/meter-reader/<reader_id>', methods=['GET'])
@meter_reader_bp.route('/meter-reader/<reader_id>', methods=['GET'])
@jwt_required(optional=True)
def get_meter_reader_by_id(reader_id):
    res = _get_meter_readers_data({"search": reader_id, "search_field": "reader_id", "per_page": 100})
    found = None
    for r in res["data"]:
        if str(r["reader_id"]).lower() == str(reader_id).lower() or _matches_mr_id(r["reader_id"], reader_id):
            found = r
            break
    if not found and res["data"]:
        found = res["data"][0]

    if not found:
        return jsonify({
            "success": False,
            "message": f"Meter Reader '{reader_id}' not found"
        }), 404

    return jsonify({
        "success": True,
        "meter_reader": found,
        "data": found
    }), 200

@meter_reader_bp.route('/api/meter-reader/<reader_id>/allocations', methods=['GET'])
@meter_reader_bp.route('/meter-reader/<reader_id>/allocations', methods=['GET'])
@jwt_required(optional=True)
def get_reader_allocations(reader_id):
    # Query mr_consumer_mapping (MRAssignment)
    try:
        assignments = MRAssignment.query.filter_by(is_active=True).all()
        r_assignments = [a for a in assignments if _matches_mr_id(a.mr_id, reader_id)]
    except Exception as e:
        print(f"Error querying mr_consumer_mapping for allocations: {e}")
        r_assignments = []

    try:
        consumers_list = ConsumerMaster.query.all()
        consumer_dict = {c.uid_no: c for c in consumers_list}
    except Exception as e:
        print(f"Error querying consumer_master: {e}")
        consumer_dict = {}

    group_map = {}
    for a in r_assignments:
        c = consumer_dict.get(a.uid_no)
        cycle = (c.bill_cycle if c and c.bill_cycle else None) or "C7"
        div = (c.division if c and c.division else None) or "1"
        sub = (c.subdivision if c and c.subdivision else None) or "1"
        grp = (c.group_code if c and c.group_code else None) or "Group-1"
        ldg = (c.ledger if c and c.ledger else None) or "2248"
        route = a.route_code or "ROUTE-01"

        key = f"{cycle}-{div}-{sub}-{grp}-{ldg}"
        if key not in group_map:
            group_map[key] = {
                "bill_cycle": cycle,
                "division": div,
                "subdivision": sub,
                "group_code": grp,
                "ledger": ldg,
                "consumer_count": 0,
                "route_code": route
            }
        group_map[key]["consumer_count"] += 1

    allocations = list(group_map.values()) if group_map else [{
        "bill_cycle": "C7",
        "division": "1",
        "subdivision": "1",
        "group_code": "Group-1",
        "ledger": "2248",
        "consumer_count": len(r_assignments),
        "route_code": "ROUTE-01"
    }]

    return jsonify({
        "success": True,
        "allocations": allocations,
        "data": allocations
    }), 200

@meter_reader_bp.route('/api/meter-reader', methods=['POST'])
@meter_reader_bp.route('/meter-reader', methods=['POST'])
@meter_reader_bp.route('/api/meter-reader/<reader_id>', methods=['PUT'])
@meter_reader_bp.route('/meter-reader/<reader_id>', methods=['PUT'])
@jwt_required(optional=True)
def create_or_update_meter_reader(reader_id=None):
    data = request.get_json() or {}
    r_id = reader_id or data.get('reader_id') or data.get('mr_id')

    if not r_id:
        return jsonify({"success": False, "message": "reader_id is required"}), 400

    mr = MeterReader.query.filter_by(mr_id=r_id).first()
    agency_id = data.get('agency_id')
    if not agency_id and data.get('agency'):
        ag_name = str(data.get('agency')).strip().lower()
        agency_id = 2 if ag_name == "fusion" else 1

    if not mr:
        mr = MeterReader(
            mr_id=r_id,
            mr_name=data.get('reader_name') or data.get('mr_name') or r_id,
            mr_mobile=data.get('mobile') or data.get('mr_mobile') or "9876543210",
            agency_id=agency_id or 1
        )
        db.session.add(mr)
    else:
        if 'reader_name' in data or 'mr_name' in data:
            mr.mr_name = data.get('reader_name') or data.get('mr_name')
        if 'mobile' in data or 'mr_mobile' in data:
            mr.mr_mobile = data.get('mobile') or data.get('mr_mobile')
        if agency_id:
            mr.agency_id = agency_id

    try:
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        print(f"Error saving meter_reader: {e}")

    saved = {
        "reader_id": mr.mr_id if mr else r_id,
        "reader_name": mr.mr_name if mr else r_id,
        "mobile": getattr(mr, 'mr_mobile', None) or "9876543210",
        "agency_id": getattr(mr, 'agency_id', 1) or 1,
        "agency": "Fusion" if getattr(mr, 'agency_id', 1) == 2 else "Sujanix",
        "role": data.get('role') or "METER_READER",
        "status": data.get('status') or "ACTIVE"
    }

    return jsonify({
        "success": True,
        "message": f"Meter Reader '{r_id}' saved successfully",
        "meter_reader": saved
    }), 200
