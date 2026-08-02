from datetime import datetime
from sqlalchemy.orm import foreign
from app.extensions import db
from app.models.meter_reader import MeterReader
from app.models.consumer import ConsumerMaster

class MRAssignment(db.Model):
    __tablename__ = 'mr_consumer_mapping'

    mapping_id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    mr_id = db.Column(db.String(100), nullable=False, index=True)
    uid_no = db.Column(db.String(100), nullable=False, index=True)
    assigned_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    is_active = db.Column(db.Boolean, default=True, nullable=False)

    # Optional / Legacy route compatibility columns
    route_code = db.Column(db.String(50), nullable=True, default="ROUTE-01")
    sequence_order = db.Column(db.Integer, nullable=True, default=1)
    status = db.Column(db.String(20), nullable=True, default='ACTIVE')
    billing_status = db.Column(db.String(20), nullable=True, default='PENDING')

    # Relationships using primaryjoin to handle string keys safely across PostgreSQL schemas
    meter_reader = db.relationship(
        'MeterReader',
        primaryjoin='MRAssignment.mr_id == foreign(MeterReader.mr_id)',
        uselist=False,
        lazy='select'
    )
    consumer = db.relationship(
        'ConsumerMaster',
        primaryjoin='MRAssignment.uid_no == foreign(ConsumerMaster.uid_no)',
        uselist=False,
        lazy='select'
    )

    def __init__(self, **kwargs):
        if 'consumer_no' in kwargs and 'uid_no' not in kwargs:
            kwargs['uid_no'] = str(kwargs.pop('consumer_no'))
        elif 'consumer_no' in kwargs:
            kwargs.pop('consumer_no')

        if 'mr_id' in kwargs and kwargs['mr_id'] is not None:
            kwargs['mr_id'] = str(kwargs['mr_id'])

        cls_cols = {c.name for c in self.__table__.columns}
        valid_kwargs = {k: v for k, v in kwargs.items() if k in cls_cols}

        super(MRAssignment, self).__init__(**valid_kwargs)

        for k, v in kwargs.items():
            if k not in cls_cols:
                setattr(self, k, v)

    @property
    def id(self):
        return self.mapping_id

    @property
    def consumer_no(self):
        return self.uid_no

    @consumer_no.setter
    def consumer_no(self, val):
        self.uid_no = str(val) if val is not None else ""

    def to_dict(self) -> dict:
        try:
            mr_name = self.meter_reader.mr_name if self.meter_reader else self.mr_id
        except Exception:
            mr_name = self.mr_id

        try:
            consumer_name = self.consumer.consumer_name if self.consumer else None
            address = self.consumer.address if self.consumer else None
            house_no = self.consumer.house_no if self.consumer else getattr(self, 'house_no', '')
            meter_no = self.consumer.meter_no if self.consumer else None
        except Exception:
            consumer_name, address, house_no, meter_no = None, None, "", None

        b_status = getattr(self, 'billing_status', None)
        if not b_status or b_status == 'PENDING':
            if self.status == 'COMPLETED':
                b_status = 'COMPLETED'
            else:
                try:
                    from app.models.electricity_bill import ElectricityBill
                    from app.models.bill import BillHeader
                    from app.models.meter_reading import MeterReading
                    has_ebill = ElectricityBill.query.filter_by(consumer_no=self.uid_no).first() is not None
                    has_header = BillHeader.query.filter_by(consumer_no=self.uid_no).first() is not None if not has_ebill else True
                    has_reading = MeterReading.query.filter_by(consumer_no=self.uid_no).first() is not None if not (has_ebill or has_header) else True
                    if has_ebill or has_header or has_reading:
                        b_status = 'COMPLETED'
                    else:
                        b_status = 'PENDING'
                except Exception:
                    b_status = 'PENDING'

        return {
            "mapping_id": self.mapping_id,
            "id": self.mapping_id,
            "mr_id": self.mr_id,
            "mr_name": mr_name,
            "uid_no": self.uid_no,
            "consumer_no": self.uid_no,
            "consumer_name": consumer_name,
            "house_no": house_no or "",
            "address": address or (f"House {house_no}" if house_no else None),
            "meter_no": meter_no,
            "assigned_at": self.assigned_at.isoformat() if self.assigned_at else None,
            "assigned_date": self.assigned_at.strftime("%Y-%m-%d") if self.assigned_at else None,
            "is_active": self.is_active,
            "status": "COMPLETED" if b_status == 'COMPLETED' else ("ACTIVE" if self.is_active else "INACTIVE"),
            "billing_status": b_status,
            "route_code": self.route_code or "ROUTE-01",
            "sequence_order": self.sequence_order or 1,
        }
