from datetime import datetime
from decimal import Decimal
from app.extensions import db

class ConsumerMaster(db.Model):
    __tablename__ = 'consumer'

    uid_no = db.Column(db.String(100), primary_key=True, index=True)
    installation_number = db.Column(db.String(100), nullable=True)
    meter_no = db.Column(db.String(100), nullable=True, index=True)
    meter_code = db.Column(db.String(50), nullable=True)
    consumer_name = db.Column(db.String(200), nullable=True, index=True)
    mobile_no = db.Column(db.String(50), nullable=True)
    category = db.Column(db.String(100), nullable=True)
    group_code = db.Column(db.String(100), nullable=True)
    group_ledger = db.Column(db.String(100), nullable=True)
    bill_cycle = db.Column(db.String(50), nullable=True)
    agency = db.Column(db.String(100), nullable=True)
    division = db.Column(db.String(50), nullable=True)
    subdivision = db.Column(db.String(50), nullable=True)
    kvah_flag = db.Column(db.String(20), nullable=True)
    bill_flag = db.Column(db.String(20), nullable=True)
    ledger = db.Column(db.String(100), nullable=True)
    house_no = db.Column(db.String(100), nullable=True)
    longitude = db.Column(db.Numeric(12, 8), nullable=True)
    latitude = db.Column(db.Numeric(12, 8), nullable=True)
    geolocation = db.Column(db.String(100), nullable=True)
    office_id = db.Column(db.Integer, nullable=True)

    # Secondary / Legacy CPDL calculation fields
    address = db.Column(db.Text, nullable=True)
    tariff_category = db.Column(db.String(50), nullable=True, default="LTDS-II")
    previous_reading = db.Column(db.Numeric(12, 2), nullable=True, default=Decimal('0.00'))
    energy_rate = db.Column(db.Numeric(10, 4), nullable=True, default=Decimal('5.5000'))
    fixed_charge = db.Column(db.Numeric(10, 2), nullable=True, default=Decimal('100.00'))
    electricity_duty_percent = db.Column(db.Numeric(5, 2), nullable=True, default=Decimal('5.00'))
    fppca_rate = db.Column(db.Numeric(10, 4), nullable=True, default=Decimal('0.2500'))
    mc_tax = db.Column(db.Numeric(10, 2), nullable=True, default=Decimal('10.00'))
    arrears = db.Column(db.Numeric(12, 2), nullable=True, default=Decimal('0.00'))
    contracted_load_kw = db.Column(db.Numeric(12, 3), nullable=True, default=Decimal('10.000'))
    recorded_load_kw = db.Column(db.Numeric(12, 3), nullable=True, default=Decimal('0.000'))
    load_85_percent_kw = db.Column(db.Numeric(12, 3), nullable=True, default=Decimal('8.500'))
    contract_demand_kva = db.Column(db.Numeric(12, 3), nullable=True, default=Decimal('0.000'))
    status = db.Column(db.String(20), nullable=True, default='ACTIVE')
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=True)

    # Added direct meter reading & location fields on consumer table
    sector = db.Column(db.String(100), nullable=True)
    village_city = db.Column(db.String(100), nullable=True)
    sanctioned_load = db.Column(db.Numeric(12, 3), nullable=True)
    reading_date = db.Column(db.String(100), nullable=True)
    prev_date = db.Column(db.String(100), nullable=True)
    prev_reading_kwh = db.Column(db.Numeric(12, 2), nullable=True)
    kwh_reading = db.Column(db.Numeric(12, 2), nullable=True)
    kvah_reading = db.Column(db.Numeric(12, 2), nullable=True)
    kva_reading = db.Column(db.Numeric(12, 2), nullable=True)
    kw_reading = db.Column(db.Numeric(12, 2), nullable=True)

    def __init__(self, **kwargs):
        if 'consumer_no' in kwargs and 'uid_no' not in kwargs:
            kwargs['uid_no'] = str(kwargs.pop('consumer_no'))
        elif 'consumer_no' in kwargs:
            kwargs.pop('consumer_no')

        cls_cols = {c.name for c in self.__table__.columns}
        valid_kwargs = {k: v for k, v in kwargs.items() if k in cls_cols}

        super(ConsumerMaster, self).__init__(**valid_kwargs)

        for k, v in kwargs.items():
            if k not in cls_cols:
                setattr(self, k, v)

    @property
    def consumer_no(self):
        return self.uid_no

    @consumer_no.setter
    def consumer_no(self, val):
        self.uid_no = str(val) if val is not None else ""

    def to_dict(self) -> dict:
        return {
            "uid_no": self.uid_no,
            "consumer_no": self.uid_no,
            "installation_number": self.installation_number,
            "meter_no": self.meter_no or "",
            "meter_code": self.meter_code,
            "consumer_name": self.consumer_name or "",
            "mobile_no": self.mobile_no or "",
            "category": self.category or "LTD",
            "group_code": self.group_code or "GRP-101",
            "group_ledger": self.group_ledger or "GL-501",
            "bill_cycle": self.bill_cycle or "C7",
            "agency": self.agency or "Sujanix",
            "division": self.division or "1",
            "subdivision": self.subdivision or "4",
            "kvah_flag": self.kvah_flag or "N",
            "bill_flag": self.bill_flag or "REG",
            "ledger": self.ledger or "LDG-01",
            "house_no": self.house_no or "",
            "address": self.address or f"House {self.house_no or ''}",
            "longitude": float(self.longitude) if self.longitude is not None else None,
            "latitude": float(self.latitude) if self.latitude is not None else None,
            "geolocation": self.geolocation,
            "office_id": self.office_id,
            "tariff_category": self.tariff_category or "LTDS-II",
            "previous_reading": float(self.previous_reading) if self.previous_reading is not None else 0.0,
            "energy_rate": float(self.energy_rate) if self.energy_rate is not None else 5.5,
            "fixed_charge": float(self.fixed_charge) if self.fixed_charge is not None else 100.0,
            "electricity_duty_percent": float(self.electricity_duty_percent) if self.electricity_duty_percent is not None else 5.0,
            "fppca_rate": float(self.fppca_rate) if self.fppca_rate is not None else 0.25,
            "mc_tax": float(self.mc_tax) if self.mc_tax is not None else 10.0,
            "arrears": float(self.arrears) if self.arrears is not None else 0.0,
            "contracted_load_kw": float(self.contracted_load_kw) if self.contracted_load_kw is not None else 10.0,
            "recorded_load_kw": float(self.recorded_load_kw) if self.recorded_load_kw is not None else 0.0,
            "load_85_percent_kw": float(self.load_85_percent_kw) if self.load_85_percent_kw is not None else 8.5,
            "contract_demand_kva": float(self.contract_demand_kva) if getattr(self, 'contract_demand_kva', None) is not None else 0.0,
            "sector": getattr(self, 'sector', None),
            "village_city": getattr(self, 'village_city', None),
            "sanctioned_load": float(self.sanctioned_load) if getattr(self, 'sanctioned_load', None) is not None else None,
            "reading_date": str(self.reading_date) if getattr(self, 'reading_date', None) else None,
            "prev_date": str(self.prev_date) if getattr(self, 'prev_date', None) else None,
            "prev_reading_kwh": float(self.prev_reading_kwh) if getattr(self, 'prev_reading_kwh', None) is not None else None,
            "kwh_reading": float(self.kwh_reading) if getattr(self, 'kwh_reading', None) is not None else None,
            "kvah_reading": float(self.kvah_reading) if getattr(self, 'kvah_reading', None) is not None else None,
            "kva_reading": float(self.kva_reading) if getattr(self, 'kva_reading', None) is not None else None,
            "kw_reading": float(self.kw_reading) if getattr(self, 'kw_reading', None) is not None else None,
            "status": self.status or "ACTIVE",
            "created_at": self.created_at.isoformat() if self.created_at else None
        }
