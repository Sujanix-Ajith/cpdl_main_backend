from decimal import Decimal
from datetime import datetime
from app.extensions import db
from app.models.user import User, UserRole
from app.models.meter_reader import MeterReader
from app.models.consumer import ConsumerMaster
from app.models.mr_assignment import MRAssignment

def seed_database():
    """Safely seed default system users and initial records if database is empty."""
    try:
        # 1. Seed Default Admin / System Users if not present
        users_to_seed = [
            {"username": "admin", "email": "admin@powerutility.com", "password": "admin123", "role": UserRole.ADMIN},
            {"username": "supervisor", "email": "supervisor@powerutility.com", "password": "supervisor123", "role": UserRole.SUPERVISOR},
            {"username": "reader1", "email": "reader1@powerutility.com", "password": "reader123", "role": UserRole.METER_READER}
        ]

        for udata in users_to_seed:
            existing = User.query.filter_by(username=udata["username"]).first()
            if not existing:
                user = User(
                    username=udata["username"],
                    email=udata["email"],
                    role=udata["role"],
                    is_active=True
                )
                user.set_password(udata["password"])
                db.session.add(user)
            else:
                if not existing.plain_password:
                    existing.plain_password = udata["password"]

        db.session.commit()
    except Exception as e:
        db.session.rollback()
        print(f"[Seed] Skipping user seed or error: {e}")

    # 2. Check if Consumers already exist (e.g. user's custom PostgreSQL database)
    try:
        if ConsumerMaster.query.first() is not None:
            print("[Seed] Existing consumers found in database. Skipping consumer sample seed.")
            return
    except Exception as e:
        print(f"[Seed] Error checking existing consumers: {e}")
        return

    # 3. Seed initial sample consumers only if table is completely empty
    try:
        sample_consumers = [
            {
                "uid_no": "3000027001",
                "consumer_name": "Rahul Sharma",
                "address": "House 102, Sector 15, Faridabad, Haryana",
                "meter_no": "MTR-889901",
                "tariff_category": "LTDS-II",
                "category": "LTDS-II",
                "status": "ACTIVE"
            },
            {
                "uid_no": "3000027002",
                "consumer_name": "Priya Patel",
                "address": "Flat 204, Royal Palms, Ahmedabad, Gujarat",
                "meter_no": "MTR-889902",
                "tariff_category": "LTDS-I",
                "category": "LTDS-I",
                "status": "ACTIVE"
            }
        ]

        for cdata in sample_consumers:
            existing_c = ConsumerMaster.query.filter_by(uid_no=cdata["uid_no"]).first()
            if not existing_c:
                c_obj = ConsumerMaster(**cdata)
                db.session.add(c_obj)

        db.session.commit()
    except Exception as e:
        db.session.rollback()
        print(f"[Seed] Skipping consumer seed due to error: {e}")

    # 4. Seed initial MeterReader and assignments if meter_reader table is empty
    try:
        reader1_mr = MeterReader.query.filter_by(mr_id="reader1").first()
        if not reader1_mr:
            reader1_mr = MeterReader(mr_id="reader1", mr_name="Reader One", mr_mobile="9876543210")
            db.session.add(reader1_mr)
            db.session.commit()

        if MRAssignment.query.first() is None:
            assignments = [
                MRAssignment(mr_id="reader1", uid_no="3000027001", route_code="ROUTE-SOUTH-01", sequence_order=1, status='ACTIVE'),
                MRAssignment(mr_id="reader1", uid_no="3000027002", route_code="ROUTE-SOUTH-01", sequence_order=2, status='ACTIVE'),
            ]
            for a in assignments:
                db.session.add(a)
            db.session.commit()
    except Exception as e:
        db.session.rollback()
        print(f"[Seed] Skipping assignment seed due to error: {e}")
