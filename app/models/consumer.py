from datetime import datetime
from decimal import Decimal
from app.extensions import db

def _safe_float(val, default=0.0):
    if val is None or val == '':
        return default
    try:
        return float(val)
    except (ValueError, TypeError):
        return default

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
    longitude = db.Column(db.String(100), nullable=True)
    latitude = db.Column(db.String(100), nullable=True)
    geolocation = db.Column(db.String(100), nullable=True)
    office_id = db.Column(db.String(100), nullable=True)

    # Secondary / Legacy CPDL calculation fields
    address = db.Column(db.Text, nullable=True)
    tariff_category = db.Column(db.String(50), nullable=True, default="LTDS-II")
    previous_reading = db.Column(db.String(100), nullable=True, default="0.00")
    energy_rate = db.Column(db.String(100), nullable=True, default="5.5000")
    fixed_charge = db.Column(db.String(100), nullable=True, default="100.00")
    electricity_duty_percent = db.Column(db.String(100), nullable=True, default="5.00")
    fppca_rate = db.Column(db.String(100), nullable=True, default="0.2500")
    mc_tax = db.Column(db.String(100), nullable=True, default="10.00")
    arrears = db.Column(db.String(100), nullable=True, default="0.00")
    contracted_load_kw = db.Column(db.String(100), nullable=True, default="10.000")
    recorded_load_kw = db.Column(db.String(100), nullable=True, default="0.000")
    load_85_percent_kw = db.Column(db.String(100), nullable=True, default="8.500")
    contract_demand_kva = db.Column(db.String(100), nullable=True, default="0.000")
    status = db.Column(db.String(20), nullable=True, default='ACTIVE')
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=True)

    # Added direct meter reading & location fields on consumer table
    sector = db.Column(db.String(100), nullable=True)
    village_city = db.Column(db.String(100), nullable=True)
    sanctioned_load = db.Column(db.String(100), nullable=True)
    reading_date = db.Column(db.String(100), nullable=True)
    prev_date = db.Column(db.String(100), nullable=True)
    prev_reading_kwh = db.Column(db.String(100), nullable=True)
    kwh_reading = db.Column(db.String(100), nullable=True)
    kvah_reading = db.Column(db.String(100), nullable=True)
    kva_reading = db.Column(db.String(100), nullable=True)
    kw_reading = db.Column(db.String(100), nullable=True)

    # Added billing summary columns
    contracted_load = db.Column(db.String(100), nullable=True)
    days_billed = db.Column(db.String(100), nullable=True)
    fixed_charges = db.Column(db.String(100), nullable=True)
    consumption_charges = db.Column(db.String(100), nullable=True)
    fppca = db.Column(db.String(100), nullable=True)
    elect_duty = db.Column(db.String(100), nullable=True)
    other_charges = db.Column(db.String(100), nullable=True)
    total_bill = db.Column(db.String(100), nullable=True)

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
            "longitude": _safe_float(self.longitude, None),
            "latitude": _safe_float(self.latitude, None),
            "geolocation": self.geolocation,
            "office_id": str(self.office_id) if self.office_id is not None else None,
            "tariff_category": self.tariff_category or "LTDS-II",
            "previous_reading": _safe_float(self.previous_reading, 0.0),
            "energy_rate": _safe_float(self.energy_rate, 5.5),
            "fixed_charge": _safe_float(self.fixed_charge, 100.0),
            "electricity_duty_percent": _safe_float(self.electricity_duty_percent, 5.0),
            "fppca_rate": _safe_float(self.fppca_rate, 0.25),
            "mc_tax": _safe_float(self.mc_tax, 10.0),
            "arrears": _safe_float(self.arrears, 0.0),
            "contracted_load_kw": _safe_float(self.contracted_load_kw, 10.0),
            "recorded_load_kw": _safe_float(self.recorded_load_kw, 0.0),
            "load_85_percent_kw": _safe_float(self.load_85_percent_kw, 8.5),
            "contract_demand_kva": _safe_float(getattr(self, 'contract_demand_kva', None), 0.0),
            "sector": getattr(self, 'sector', None),
            "village_city": getattr(self, 'village_city', None),
            "sanctioned_load": _safe_float(getattr(self, 'sanctioned_load', None), None),
            "reading_date": str(self.reading_date) if getattr(self, 'reading_date', None) else None,
            "prev_date": str(self.prev_date) if getattr(self, 'prev_date', None) else None,
            "prev_reading_kwh": _safe_float(getattr(self, 'prev_reading_kwh', None), None),
            "kwh_reading": _safe_float(getattr(self, 'kwh_reading', None), None),
            "kvah_reading": _safe_float(getattr(self, 'kvah_reading', None), None),
            "kva_reading": _safe_float(getattr(self, 'kva_reading', None), None),
            "kw_reading": _safe_float(getattr(self, 'kw_reading', None), None),
            "contracted_load": _safe_float(getattr(self, 'contracted_load', None), None),
            "days_billed": int(_safe_float(getattr(self, 'days_billed', None), 0)) if getattr(self, 'days_billed', None) is not None else None,
            "fixed_charges": _safe_float(getattr(self, 'fixed_charges', None), None),
            "consumption_charges": _safe_float(getattr(self, 'consumption_charges', None), None),
            "fppca": _safe_float(getattr(self, 'fppca', None), None),
            "elect_duty": _safe_float(getattr(self, 'elect_duty', None), None),
            "other_charges": _safe_float(getattr(self, 'other_charges', None), None),
            "total_bill": _safe_float(getattr(self, 'total_bill', None), None),
            "status": self.status or "ACTIVE",
            "created_at": self.created_at.isoformat() if self.created_at else None
        }
