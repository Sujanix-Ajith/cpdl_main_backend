from datetime import datetime, date
from decimal import Decimal
import base64
from app.extensions import db

class ElectricityBill(db.Model):
    __tablename__ = 'electricity_bill'

    # Primary Key
    id = db.Column(db.BigInteger, primary_key=True, autoincrement=True)

    # A. Utility / Bill Header
    utility_name = db.Column(db.String(200), nullable=True)
    document_type = db.Column(db.String(100), nullable=True)
    bill_month = db.Column(db.String(30), nullable=True)
    bill_date = db.Column(db.Date, nullable=True)
    print_datetime = db.Column(db.DateTime, nullable=True)
    payment_qr = db.Column(db.LargeBinary, nullable=True)

    # B. Consumer / Account Identifiers
    consumer_name = db.Column(db.String(200), nullable=True)
    consumer_no = db.Column(db.String(50), nullable=True, index=True)
    bill_no = db.Column(db.String(50), nullable=True, index=True)
    old_ac_no = db.Column(db.String(50), nullable=True)
    bp_no = db.Column(db.String(50), nullable=True)
    installation_no = db.Column(db.String(50), nullable=True)
    address = db.Column(db.JSON, nullable=True)
    mobile_masked = db.Column(db.String(20), nullable=True)

    # C. Connection / Tariff
    tariff_category = db.Column(db.String(50), nullable=True)
    consumer_class = db.Column(db.String(100), nullable=True)
    connection_status = db.Column(db.String(50), nullable=True)
    phase_type = db.Column(db.String(30), nullable=True)
    supply_voltage = db.Column(db.String(50), nullable=True)
    sanctioned_load_kw = db.Column(db.Numeric(12, 3), nullable=True)
    contract_demand_kva = db.Column(db.Numeric(12, 3), nullable=True)
    security_amount = db.Column(db.Numeric(14, 2), nullable=True)
    connection_date = db.Column(db.Date, nullable=True)
    sub_division = db.Column(db.String(150), nullable=True)
    feeder_code = db.Column(db.String(100), nullable=True)
    book_group = db.Column(db.String(100), nullable=True)

    # D. Meter
    meter_no = db.Column(db.String(50), nullable=True)
    meter_status = db.Column(db.String(50), nullable=True)
    meter_type = db.Column(db.String(50), nullable=True)
    meter_mf = db.Column(db.Numeric(10, 3), nullable=True)
    meter_mdi_capable = db.Column(db.Boolean, nullable=True)

    # E. Reading & Consumption
    prev_reading_date = db.Column(db.Date, nullable=True)
    curr_reading_date = db.Column(db.Date, nullable=True)
    billed_days = db.Column(db.Integer, nullable=True)
    period_months = db.Column(db.Numeric(6, 2), nullable=True)
    prev_reading_kwh = db.Column(db.Numeric(14, 3), nullable=True)
    curr_reading_kwh = db.Column(db.Numeric(14, 3), nullable=True)
    units_import_kwh = db.Column(db.Numeric(14, 3), nullable=True)
    prev_reading_kvah = db.Column(db.Numeric(14, 3), nullable=True)
    curr_reading_kvah = db.Column(db.Numeric(14, 3), nullable=True)
    units_kvah = db.Column(db.Numeric(14, 3), nullable=True)
    units_export_kwh = db.Column(db.Numeric(14, 3), nullable=True)
    mdi = db.Column(db.Numeric(12, 3), nullable=True)
    power_factor = db.Column(db.Numeric(6, 3), nullable=True)
    reading_status = db.Column(db.String(50), nullable=True)
    billing_demand = db.Column(db.Numeric(12, 3), nullable=True)

    # F. Bill Charges
    energy_charges = db.Column(db.Numeric(14, 2), nullable=True)
    fixed_charges = db.Column(db.Numeric(14, 2), nullable=True)
    electricity_duty = db.Column(db.Numeric(14, 2), nullable=True)
    municipal_tax = db.Column(db.Numeric(14, 2), nullable=True)
    fppca_adj = db.Column(db.Numeric(14, 2), nullable=True)
    acd_interest = db.Column(db.Numeric(14, 2), nullable=True)
    other_charges = db.Column(db.Numeric(14, 2), nullable=True)
    solar_credit = db.Column(db.Numeric(14, 2), nullable=True)
    pf_adjustment = db.Column(db.Numeric(14, 2), nullable=True)
    meter_rent = db.Column(db.Numeric(14, 2), nullable=True)

    # G. Totals, Arrears & Amount Payable
    total_charges = db.Column(db.Numeric(14, 2), nullable=True)
    current_bill = db.Column(db.Numeric(14, 2), nullable=True)
    arrears = db.Column(db.Numeric(14, 2), nullable=True)
    last_payment_amount = db.Column(db.Numeric(14, 2), nullable=True)
    last_payment_date = db.Column(db.Date, nullable=True)
    net_payable = db.Column(db.Numeric(14, 2), nullable=True)
    amount_within_due = db.Column(db.Numeric(14, 2), nullable=True)
    dps_amount = db.Column(db.Numeric(14, 2), nullable=True)
    amount_after_due = db.Column(db.Numeric(14, 2), nullable=True)
    due_date_cash = db.Column(db.Date, nullable=True)
    due_date_online = db.Column(db.Date, nullable=True)

    # H. Footer / References
    ref_numbers = db.Column(db.JSON, nullable=True)
    bill_messages = db.Column(db.Text, nullable=True)

    # Audit Columns
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    def _format_date(self, val):
        if isinstance(val, (datetime, date)):
            return val.isoformat()
        return val

    def _format_num(self, val):
        if val is not None:
            return float(val)
        return None

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "utility_name": self.utility_name,
            "document_type": self.document_type,
            "bill_month": self.bill_month,
            "bill_date": self._format_date(self.bill_date),
            "print_datetime": self._format_date(self.print_datetime),
            "payment_qr": base64.b64encode(self.payment_qr).decode('utf-8') if self.payment_qr else None,

            "consumer_name": self.consumer_name,
            "consumer_no": self.consumer_no,
            "bill_no": self.bill_no,
            "old_ac_no": self.old_ac_no,
            "bp_no": self.bp_no,
            "installation_no": self.installation_no,
            "address": self.address,
            "mobile_masked": self.mobile_masked,

            "tariff_category": self.tariff_category,
            "consumer_class": self.consumer_class,
            "connection_status": self.connection_status,
            "phase_type": self.phase_type,
            "supply_voltage": self.supply_voltage,

            "sanctioned_load_kw": self._format_num(self.sanctioned_load_kw),
            "contract_demand_kva": self._format_num(self.contract_demand_kva),
            "security_amount": self._format_num(self.security_amount),
            "connection_date": self._format_date(self.connection_date),
            "sub_division": self.sub_division,
            "feeder_code": self.feeder_code,
            "book_group": self.book_group,

            "meter_no": self.meter_no,
            "meter_status": self.meter_status,
            "meter_type": self.meter_type,
            "meter_mf": self._format_num(self.meter_mf),
            "meter_mdi_capable": self.meter_mdi_capable,

            "prev_reading_date": self._format_date(self.prev_reading_date),
            "curr_reading_date": self._format_date(self.curr_reading_date),
            "billed_days": self.billed_days,
            "period_months": self._format_num(self.period_months),
            "prev_reading_kwh": self._format_num(self.prev_reading_kwh),
            "curr_reading_kwh": self._format_num(self.curr_reading_kwh),
            "units_import_kwh": self._format_num(self.units_import_kwh),
            "prev_reading_kvah": self._format_num(self.prev_reading_kvah),
            "curr_reading_kvah": self._format_num(self.curr_reading_kvah),
            "units_kvah": self._format_num(self.units_kvah),
            "units_export_kwh": self._format_num(self.units_export_kwh),
            "mdi": self._format_num(self.mdi),
            "power_factor": self._format_num(self.power_factor),
            "reading_status": self.reading_status,
            "billing_demand": self._format_num(self.billing_demand),

            "energy_charges": self._format_num(self.energy_charges),
            "fixed_charges": self._format_num(self.fixed_charges),
            "electricity_duty": self._format_num(self.electricity_duty),
            "municipal_tax": self._format_num(self.municipal_tax),
            "fppca_adj": self._format_num(self.fppca_adj),
            "acd_interest": self._format_num(self.acd_interest),
            "other_charges": self._format_num(self.other_charges),
            "solar_credit": self._format_num(self.solar_credit),
            "pf_adjustment": self._format_num(self.pf_adjustment),
            "meter_rent": self._format_num(self.meter_rent),

            "total_charges": self._format_num(self.total_charges),
            "current_bill": self._format_num(self.current_bill),
            "arrears": self._format_num(self.arrears),
            "last_payment_amount": self._format_num(self.last_payment_amount),
            "last_payment_date": self._format_date(self.last_payment_date),
            "net_payable": self._format_num(self.net_payable),
            "amount_within_due": self._format_num(self.amount_within_due),
            "dps_amount": self._format_num(self.dps_amount),
            "amount_after_due": self._format_num(self.amount_after_due),
            "due_date_cash": self._format_date(self.due_date_cash),
            "due_date_online": self._format_date(self.due_date_online),

            "ref_numbers": self.ref_numbers,
            "bill_messages": self.bill_messages,
            "created_at": self._format_date(self.created_at),
            "updated_at": self._format_date(self.updated_at)
        }
