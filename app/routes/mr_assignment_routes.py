from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from app.extensions import db
from app.models.mr_assignment import MRAssignment
from app.models.meter_reader import MeterReader
from app.models.user import User
from app.models.consumer import ConsumerMaster
from app.utils.errors import ValidationError, NotFoundError

mr_assignment_bp = Blueprint('mr_assignment', __name__)

def _normalize_mr_str(val: str) -> str:
    if not val:
        return ""
    val_str = str(val).strip().lower()
    if "@" in val_str:
        val_str = val_str.split("@")[0]
    return val_str.replace("_", " ").replace("-", " ")

def _get_mr_candidates(raw_mr_id: str) -> set:
    candidates = set()
    if not raw_mr_id:
        return candidates

    s = str(raw_mr_id).strip()
    norm = _normalize_mr_str(s)

    candidates.add(s)
    candidates.add(s.lower())
    candidates.add(s.upper())
    candidates.add(norm)
    candidates.add(norm.upper())
    candidates.add(norm.replace(" ", "_"))
    candidates.add(norm.replace(" ", "_").upper())

    # Find matching Users
    try:
        users = User.query.filter(
            (User.username.ilike(s)) | (User.email.ilike(s))
        ).all()

        for u in users:
            if u.username:
                candidates.add(u.username)
                candidates.add(u.username.lower())
                candidates.add(u.username.upper())
                u_norm = _normalize_mr_str(u.username)
                candidates.add(u_norm)
                candidates.add(u_norm.upper())
                candidates.add(u_norm.replace(" ", "_"))
    except Exception as e:
        print(f"User query error in candidates: {e}")

    # Find matching MeterReaders
    readers = MeterReader.query.filter(
        (MeterReader.mr_id.ilike(s)) | (MeterReader.mr_name.ilike(s))
    ).all()

    for mr in readers:
        if mr.mr_id:
            candidates.add(mr.mr_id)
            candidates.add(mr.mr_id.lower())
            candidates.add(mr.mr_id.upper())
            candidates.add(_normalize_mr_str(mr.mr_id))
            candidates.add(_normalize_mr_str(mr.mr_id).upper())
        if mr.mr_name:
            candidates.add(mr.mr_name)
            candidates.add(mr.mr_name.lower())
            candidates.add(mr.mr_name.upper())
            candidates.add(_normalize_mr_str(mr.mr_name))
            candidates.add(_normalize_mr_str(mr.mr_name).upper())

    return {c for c in candidates if c}

def _build_mr_query_filter(raw_mr_id: str):
    candidates = _get_mr_candidates(raw_mr_id)
    if not candidates:
        return db.func.lower(MRAssignment.mr_id) == str(raw_mr_id).strip().lower()

    norm_col = db.func.lower(db.func.replace(db.func.replace(MRAssignment.mr_id, '_', ' '), '-', ' '))
    clauses = []
    for c in candidates:
        c_str = str(c).strip()
        c_norm = _normalize_mr_str(c_str)
        clauses.append(db.func.lower(MRAssignment.mr_id) == c_str.lower())
        clauses.append(MRAssignment.mr_id == c_str)
        clauses.append(norm_col == c_norm)

    return db.or_(*clauses)

def _ensure_mr_and_consumer_exist(mr_id_str: str, uid_no_str: str):
    """Ensure parent rows exist in meter_reader and consumer tables."""
    mr = MeterReader.query.filter_by(mr_id=mr_id_str).first()
    if not mr:
        try:
            user = User.query.filter(
                (User.username.ilike(mr_id_str)) | (User.email.ilike(mr_id_str))
            ).first()
            name = user.username if user else mr_id_str
        except Exception:
            name = mr_id_str
        mr = MeterReader(mr_id=mr_id_str, mr_name=name)
        db.session.add(mr)

    c = ConsumerMaster.query.filter_by(uid_no=uid_no_str).first()
    if not c:
        c = ConsumerMaster(uid_no=uid_no_str, consumer_name=f"Consumer {uid_no_str}")
        db.session.add(c)

    try:
        db.session.flush()
    except Exception:
        db.session.rollback()

@mr_assignment_bp.route('/api/mr-assignment', methods=['POST'])
@mr_assignment_bp.route('/api/mr_assignment', methods=['POST'])
@mr_assignment_bp.route('/api/mr_consumer_mapping', methods=['POST'])
@mr_assignment_bp.route('/api/mr-consumer-mapping', methods=['POST'])
@jwt_required(optional=True)
def create_assignment():
    data = request.get_json() or {}
    raw_mr_id = data.get('mr_id')
    consumer_no = data.get('consumer_no') or data.get('uid_no')
    route_code = data.get('route_code', 'ROUTE-01')
    sequence_order = data.get('sequence_order', 1)
    status = data.get('status', 'ACTIVE')
    is_active = data.get('is_active', True)

    if not raw_mr_id or not consumer_no:
        raise ValidationError("mr_id and consumer_no or uid_no are required")

    str_mr_id = str(raw_mr_id).strip()
    str_consumer_no = str(consumer_no).strip()

    _ensure_mr_and_consumer_exist(str_mr_id, str_consumer_no)

    existing = MRAssignment.query.filter(
        _build_mr_query_filter(str_mr_id) & 
        ((MRAssignment.uid_no == str_consumer_no) | (MRAssignment.mapping_id == (int(str_consumer_no) if str_consumer_no.isdigit() else -1)))
    ).first()

    if existing:
        existing.route_code = route_code
        existing.sequence_order = sequence_order
        existing.status = status
        existing.is_active = is_active
        db.session.commit()
        return jsonify({
            "success": True,
            "message": "MR Consumer assignment updated successfully",
            "assignment": existing.to_dict()
        }), 200

    assignment = MRAssignment(
        mr_id=str_mr_id,
        uid_no=str_consumer_no,
        route_code=route_code,
        sequence_order=sequence_order,
        status=status,
        is_active=is_active
    )
    db.session.add(assignment)
    db.session.commit()

    return jsonify({
        "success": True,
        "message": "Consumer successfully assigned to Meter Reader",
        "assignment": assignment.to_dict()
    }), 201

@mr_assignment_bp.route('/api/mr-assignment/bulk-assign', methods=['POST'])
@mr_assignment_bp.route('/api/mr_assignment/bulk-assign', methods=['POST'])
@mr_assignment_bp.route('/api/mr_consumer_mapping/bulk-assign', methods=['POST'])
@mr_assignment_bp.route('/api/mr-consumer-mapping/bulk-assign', methods=['POST'])
@jwt_required(optional=True)
def bulk_assign():
    data = request.get_json() or {}
    raw_mr_id = data.get('mr_id')
    items = data.get('consumer_nos') or data.get('uids') or data.get('consumer_list') or []
    route_code = data.get('route_code', 'ROUTE-01')

    if not raw_mr_id or not items or not isinstance(items, list):
        raise ValidationError("mr_id and array of consumer_nos or uids are required")

    str_mr_id = str(raw_mr_id).strip()

    created = []
    for idx, item in enumerate(items, start=1):
        c_no = str(item).strip()
        _ensure_mr_and_consumer_exist(str_mr_id, c_no)

        existing = MRAssignment.query.filter(
            _build_mr_query_filter(str_mr_id) & 
            (MRAssignment.uid_no == c_no)
        ).first()

        if existing:
            existing.route_code = route_code
            existing.sequence_order = idx
            existing.status = 'ACTIVE'
            existing.is_active = True
            created.append(existing)
        else:
            assignment = MRAssignment(
                mr_id=str_mr_id,
                uid_no=c_no,
                route_code=route_code,
                sequence_order=idx,
                status='ACTIVE',
                is_active=True
            )
            db.session.add(assignment)
            created.append(assignment)

    db.session.commit()

    return jsonify({
        "success": True,
        "message": f"Successfully mapped {len(created)} consumers to Meter Reader {str_mr_id}",
        "assignments": [a.to_dict() for a in created]
    }), 200

@mr_assignment_bp.route('/api/mr-assignment', methods=['GET'])
@mr_assignment_bp.route('/api/mr_assignment', methods=['GET'])
@mr_assignment_bp.route('/api/mr_consumer_mapping', methods=['GET'])
@mr_assignment_bp.route('/api/mr-consumer-mapping', methods=['GET'])
@jwt_required(optional=True)
def list_assignments():
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 50, type=int)
    mr_id = request.args.get('mr_id', type=str)
    consumer_no = request.args.get('consumer_no', type=str) or request.args.get('uid_no', type=str)
    status = request.args.get('status', type=str)

    query = MRAssignment.query

    if mr_id:
        query = query.filter(_build_mr_query_filter(mr_id))
    if consumer_no:
        query = query.filter(db.func.lower(MRAssignment.uid_no) == consumer_no.strip().lower())
    if status:
        query = query.filter_by(status=status)

    pagination = query.paginate(page=page, per_page=per_page, error_out=False)

    return jsonify({
        "success": True,
        "items": [item.to_dict() for item in pagination.items],
        "total": pagination.total,
        "page": page,
        "pages": pagination.pages,
        "per_page": per_page
    }), 200

@mr_assignment_bp.route('/api/mr-assignment/mr/<mr_id>', methods=['GET'])
@mr_assignment_bp.route('/api/mr_assignment/mr/<mr_id>', methods=['GET'])
@mr_assignment_bp.route('/api/mr_consumer_mapping/mr/<mr_id>', methods=['GET'])
@mr_assignment_bp.route('/api/mr-consumer-mapping/mr/<mr_id>', methods=['GET'])
@jwt_required(optional=True)
def get_mr_assigned_consumers(mr_id):
    str_mr_id = str(mr_id).strip()

    assignments = MRAssignment.query.filter(
        _build_mr_query_filter(str_mr_id)
    ).all()

    # Look up user details if any
    try:
        user = User.query.filter(
            (User.username.ilike(str_mr_id)) | (User.email.ilike(str_mr_id))
        ).first()
        mr_name = user.username if user else str_mr_id
    except Exception:
        mr_name = str_mr_id

    return jsonify({
        "success": True,
        "mr_id": str_mr_id,
        "mr_name": mr_name,
        "total_assigned": len(assignments),
        "assignments": [a.to_dict() for a in assignments]
    }), 200

@mr_assignment_bp.route('/api/mr-assignment/consumer/<consumer_no>', methods=['GET'])
@mr_assignment_bp.route('/api/mr_assignment/consumer/<consumer_no>', methods=['GET'])
@mr_assignment_bp.route('/api/mr_consumer_mapping/consumer/<consumer_no>', methods=['GET'])
@mr_assignment_bp.route('/api/mr-consumer-mapping/consumer/<consumer_no>', methods=['GET'])
@jwt_required(optional=True)
def get_consumer_assigned_mr(consumer_no):
    str_c_no = str(consumer_no).strip()
    assignments = MRAssignment.query.filter(
        db.func.lower(MRAssignment.uid_no) == str_c_no.lower()
    ).all()

    return jsonify({
        "success": True,
        "consumer_no": str_c_no,
        "uid_no": str_c_no,
        "assignments": [a.to_dict() for a in assignments]
    }), 200

@mr_assignment_bp.route('/api/mr-assignment/<assignment_id>', methods=['PUT'])
@mr_assignment_bp.route('/api/mr_assignment/<assignment_id>', methods=['PUT'])
@mr_assignment_bp.route('/api/mr_consumer_mapping/<assignment_id>', methods=['PUT'])
@jwt_required(optional=True)
def update_assignment(assignment_id):
    assignment = MRAssignment.query.filter(
        (MRAssignment.mapping_id == (int(assignment_id) if str(assignment_id).isdigit() else -1))
    ).first()

    if not assignment:
        raise NotFoundError(f"Assignment with id {assignment_id} not found")

    data = request.get_json() or {}
    if 'route_code' in data:
        assignment.route_code = data['route_code']
    if 'sequence_order' in data:
        assignment.sequence_order = data['sequence_order']
    if 'status' in data:
        assignment.status = data['status']
    if 'is_active' in data:
        assignment.is_active = bool(data['is_active'])
    if 'mr_id' in data:
        str_mr_id = str(data['mr_id']).strip()
        _ensure_mr_and_consumer_exist(str_mr_id, assignment.uid_no)
        assignment.mr_id = str_mr_id

    db.session.commit()

    return jsonify({
        "success": True,
        "message": "Assignment updated successfully",
        "assignment": assignment.to_dict()
    }), 200

@mr_assignment_bp.route('/api/mr-assignment/<assignment_id>', methods=['DELETE'])
@mr_assignment_bp.route('/api/mr_assignment/<assignment_id>', methods=['DELETE'])
@mr_assignment_bp.route('/api/mr_consumer_mapping/<assignment_id>', methods=['DELETE'])
@jwt_required(optional=True)
def delete_assignment(assignment_id):
    assignment = MRAssignment.query.filter(
        (MRAssignment.mapping_id == (int(assignment_id) if str(assignment_id).isdigit() else -1))
    ).first()

    if not assignment:
        raise NotFoundError(f"Assignment with id {assignment_id} not found")

    db.session.delete(assignment)
    db.session.commit()

    return jsonify({
        "success": True,
        "message": "Assignment removed successfully"
    }), 200

def _apply_hierarchy_filters(query, bill_cycle=None, agency=None, division=None, subdivision=None, group_code=None, ledger=None):
    if bill_cycle and str(bill_cycle).strip():
        b_str = str(bill_cycle).strip().lower()
        query = query.filter(db.func.lower(db.cast(ConsumerMaster.bill_cycle, db.String)) == b_str)
    if agency and str(agency).strip():
        a_str = str(agency).strip().lower()
        query = query.filter(db.func.lower(db.cast(ConsumerMaster.agency, db.String)) == a_str)
    if division and str(division).strip():
        d_str = str(division).strip().lower()
        query = query.filter(db.func.lower(db.cast(ConsumerMaster.division, db.String)) == d_str)
    if subdivision and str(subdivision).strip():
        s_str = str(subdivision).strip().lower()
        query = query.filter(db.func.lower(db.cast(ConsumerMaster.subdivision, db.String)) == s_str)
    if group_code and str(group_code).strip():
        g_str = str(group_code).strip().lower()
        query = query.filter(
            (db.func.lower(db.cast(ConsumerMaster.group_code, db.String)) == g_str) |
            (db.func.lower(db.cast(ConsumerMaster.group_ledger, db.String)) == g_str)
        )
    if ledger and str(ledger).strip():
        l_str = str(ledger).strip().lower()
        query = query.filter(db.func.lower(db.cast(ConsumerMaster.ledger, db.String)) == l_str)
    return query

@mr_assignment_bp.route('/api/admin/hierarchy-options', methods=['GET'])
@mr_assignment_bp.route('/api/hierarchy/options', methods=['GET'])
@jwt_required(optional=True)
def get_hierarchy_options():
    bill_cycle = request.args.get('bill_cycle', type=str)
    agency = request.args.get('agency', type=str)
    division = request.args.get('division', type=str)
    subdivision = request.args.get('subdivision', type=str) or request.args.get('sub_division', type=str)
    group_code = request.args.get('group_code', type=str) or request.args.get('group', type=str)

    query = _apply_hierarchy_filters(
        ConsumerMaster.query,
        bill_cycle=bill_cycle,
        agency=agency,
        division=division,
        subdivision=subdivision,
        group_code=group_code
    )

    consumers = query.all()
    all_consumers = ConsumerMaster.query.all() if not (bill_cycle or agency or division or subdivision or group_code) else consumers

    bill_cycles = sorted(list({str(c.bill_cycle) for c in all_consumers if c.bill_cycle}))
    agencies = sorted(list({str(getattr(c, 'agency', None)) for c in consumers if getattr(c, 'agency', None)}))
    divisions = sorted(list({str(getattr(c, 'division', None)) for c in consumers if getattr(c, 'division', None)}))
    subdivisions = sorted(list({str(getattr(c, 'subdivision', None)) for c in consumers if getattr(c, 'subdivision', None)}))
    groups = sorted(list({str(c.group_code) for c in consumers if c.group_code}))
    ledgers = sorted(list({str(c.ledger) for c in consumers if c.ledger}))

    if not bill_cycles:
        bill_cycles = ["C7", "C8", "C9"]
    if not agencies:
        agencies = ["Sujanix", "Fusion"]
    if not divisions:
        divisions = ["1", "2"]
    if not subdivisions:
        subdivisions = ["1", "2", "4"]
    if not groups:
        groups = ["Group-6", "Group-1"]
    if not ledgers:
        ledgers = ["PL", "15 PL", "47 PL"]

    return jsonify({
        "success": True,
        "filters_applied": {
            "bill_cycle": bill_cycle,
            "agency": agency,
            "division": division,
            "subdivision": subdivision,
            "group_code": group_code
        },
        "options": {
            "bill_cycles": bill_cycles,
            "agencies": agencies,
            "divisions": divisions,
            "subdivisions": subdivisions,
            "groups": groups,
            "ledgers": ledgers
        }
    }), 200

@mr_assignment_bp.route('/api/admin/consumers-by-hierarchy', methods=['GET'])
@mr_assignment_bp.route('/api/consumers/by-hierarchy', methods=['GET'])
@jwt_required(optional=True)
def get_consumers_by_hierarchy():
    bill_cycle = request.args.get('bill_cycle', type=str)
    agency = request.args.get('agency', type=str)
    division = request.args.get('division', type=str)
    subdivision = request.args.get('subdivision', type=str) or request.args.get('sub_division', type=str)
    group_code = request.args.get('group_code', type=str) or request.args.get('group', type=str)
    ledger = request.args.get('ledger', type=str)
    unassigned_only = str(request.args.get('unassigned_only', 'false')).lower() == 'true'

    query = _apply_hierarchy_filters(
        ConsumerMaster.query,
        bill_cycle=bill_cycle,
        agency=agency,
        division=division,
        subdivision=subdivision,
        group_code=group_code,
        ledger=ledger
    )

    consumers = query.all()

    # Pre-fetch active assignments in a single query
    assignments = MRAssignment.query.filter_by(is_active=True).all()
    assigned_map = {a.uid_no: a for a in assignments}

    results = []
    unassigned_count = 0
    assigned_count = 0

    for c in consumers:
        a = assigned_map.get(c.uid_no)
        is_assigned = a is not None
        if unassigned_only and is_assigned:
            continue

        if is_assigned:
            assigned_count += 1
            mr_id = a.mr_id
            mr_name = a.meter_reader.mr_name if (hasattr(a, 'meter_reader') and a.meter_reader) else mr_id
        else:
            unassigned_count += 1
            mr_id = None
            mr_name = None

        c_dict = c.to_dict()
        b_status = getattr(a, 'billing_status', 'PENDING') if a else "PENDING"

        results.append({
            **c_dict,
            "is_assigned": is_assigned,
            "assigned_mr_id": mr_id,
            "assigned_mr_name": mr_name,
            "billing_status": b_status,
            "house_no": c.house_no or "",
            "address": c.address or f"House {c.house_no or ''}"
        })

    return jsonify({
        "success": True,
        "total": len(results),
        "unassigned_count": unassigned_count,
        "assigned_count": assigned_count,
        "consumers": results,
        "data": results
    }), 200

@mr_assignment_bp.route('/api/admin/assign-by-hierarchy', methods=['POST'])
@mr_assignment_bp.route('/api/mr-assignment/assign-hierarchy', methods=['POST'])
@jwt_required(optional=True)
def assign_by_hierarchy():
    data = request.get_json() or {}
    raw_mr_id = data.get('mr_id')
    bill_cycle = data.get('bill_cycle')
    agency = data.get('agency')
    division = data.get('division')
    subdivision = data.get('subdivision') or data.get('sub_division')
    group_code = data.get('group_code') or data.get('group')
    ledger = data.get('ledger')
    consumer_nos = data.get('consumer_nos') or data.get('uids')
    route_code = data.get('route_code', 'ROUTE-01')

    if not raw_mr_id:
        raise ValidationError("mr_id is required")

    str_mr_id = str(raw_mr_id).strip()

    query = _apply_hierarchy_filters(
        ConsumerMaster.query,
        bill_cycle=bill_cycle,
        agency=agency,
        division=division,
        subdivision=subdivision,
        group_code=group_code,
        ledger=ledger
    )

    if consumer_nos and isinstance(consumer_nos, list):
        query = query.filter(ConsumerMaster.uid_no.in_([str(x).strip() for x in consumer_nos]))

    consumers = query.all()

    if not consumers:
        return jsonify({
            "success": False,
            "message": "No consumers found matching the selected hierarchy criteria"
        }), 404

    # Ensure MeterReader row exists once
    mr = MeterReader.query.filter_by(mr_id=str_mr_id).first()
    if not mr:
        try:
            user = User.query.filter(
                (User.username.ilike(str_mr_id)) | (User.email.ilike(str_mr_id))
            ).first()
            name = user.username if user else str_mr_id
        except Exception:
            name = str_mr_id
        mr = MeterReader(mr_id=str_mr_id, mr_name=name, agency_id=1)
        db.session.add(mr)
        try:
            db.session.flush()
        except Exception:
            db.session.rollback()

    # Pre-fetch existing assignments for this MR in bulk
    existing_assignments = MRAssignment.query.filter(
        _build_mr_query_filter(str_mr_id)
    ).all()
    existing_map = {a.uid_no: a for a in existing_assignments}

    assigned_items = []
    for idx, c in enumerate(consumers, start=1):
        existing = existing_map.get(c.uid_no)
        if existing:
            existing.route_code = route_code
            existing.sequence_order = idx
            existing.status = existing.status or 'ACTIVE'
            existing.is_active = True
            assigned_items.append(existing)
        else:
            assignment = MRAssignment(
                mr_id=str_mr_id,
                uid_no=c.uid_no,
                route_code=route_code,
                sequence_order=idx,
                status='ACTIVE',
                billing_status='PENDING',
                is_active=True
            )
            db.session.add(assignment)
            assigned_items.append(assignment)

    try:
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        print(f"Error committing assign_by_hierarchy: {e}")
        return jsonify({
            "success": False,
            "message": f"Database error during bulk assignment: {str(e)}"
        }), 500

    return jsonify({
        "success": True,
        "message": f"Successfully assigned {len(assigned_items)} consumer(s) under ledger {ledger or 'ALL'} to Meter Reader {str_mr_id}",
        "assigned_count": len(assigned_items),
        "mr_id": str_mr_id,
        "assignments": [a.to_dict() for a in assigned_items]
    }), 200
