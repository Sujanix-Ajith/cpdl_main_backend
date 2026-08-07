from datetime import datetime
from app.extensions import db

class ReadingMaster(db.Model):
    __tablename__ = 'readingmaster'

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    createdatstamp = db.Column(db.Text, nullable=True)
    uid_no = db.Column(db.Text, nullable=True, index=True)
    installation_number = db.Column(db.Text, nullable=True)
    meter_no = db.Column(db.Text, nullable=True)
    meter_code = db.Column(db.Text, nullable=True)
    group = db.Column(db.Text, nullable=True)
    groupledger = db.Column(db.Text, nullable=True)
    consumername = db.Column(db.Text, nullable=True)
    mobile_no = db.Column(db.Text, nullable=True)
    reading_date = db.Column(db.Text, nullable=True)
    category = db.Column(db.Text, nullable=True)
    bill_cycle = db.Column(db.Text, nullable=True)
    kvah_flag = db.Column(db.Text, nullable=True)
    village_city = db.Column(db.Text, nullable=True)
    billflag = db.Column(db.Text, nullable=True)
    division = db.Column(db.Text, nullable=True)
    subdivision = db.Column(db.Text, nullable=True)
    sector = db.Column(db.Text, nullable=True)
    ledger = db.Column(db.Text, nullable=True)
    houseno = db.Column(db.Text, nullable=True)
    lon = db.Column(db.Text, nullable=True)
    lat = db.Column(db.Text, nullable=True)
    geolocation = db.Column(db.Text, nullable=True)
    mr_name = db.Column(db.Text, nullable=True)
    mr_mobile_no = db.Column(db.Text, nullable=True)
    mr_id = db.Column(db.Text, nullable=True, index=True)
    agency = db.Column(db.Text, nullable=True)
    prev_meter_code = db.Column(db.Text, nullable=True)
    prev_reading_kwh = db.Column(db.Text, nullable=True)
    prev_date = db.Column(db.Text, nullable=True)
    flagchange = db.Column(db.Text, nullable=True)
    provisionalflag = db.Column(db.Text, nullable=True)
    bigimage = db.Column(db.Text, nullable=True)
    kwh_scan_value = db.Column(db.Text, nullable=True)
    kvah_reading = db.Column(db.Text, nullable=True)
    kvah_image = db.Column(db.Text, nullable=True)
    kva_reading = db.Column(db.Text, nullable=True)
    kvah_imp_reading = db.Column(db.Text, nullable=True)
    kvah_exp_reading = db.Column(db.Text, nullable=True)
    kvah_gen_reading = db.Column(db.Text, nullable=True)
    kvah_imp_image = db.Column(db.Text, nullable=True)
    kvah_exp_image = db.Column(db.Text, nullable=True)
    kvah_gen_image = db.Column(db.Text, nullable=True)
    kva_image = db.Column(db.Text, nullable=True)
    kw_image = db.Column(db.Text, nullable=True)
    kwh_image = db.Column(db.Text, nullable=True)
    kw_reading = db.Column(db.Text, nullable=True)
    kwh_reading = db.Column(db.Text, nullable=True)
    reading_type = db.Column(db.Text, nullable=True)
    validationstatus = db.Column(db.Text, nullable=True)
    connstatus = db.Column(db.Text, nullable=True)
    month = db.Column(db.Text, nullable=True)
    analysis_remark = db.Column(db.Text, nullable=True)
    status = db.Column(db.Text, nullable=True)
    abnormality_status = db.Column(db.Text, nullable=True)
    solarflag = db.Column(db.Text, nullable=True)
    prev_kwh_exp = db.Column(db.Text, nullable=True)
    impreading = db.Column(db.Text, nullable=True)
    expreading = db.Column(db.Text, nullable=True)
    genreading = db.Column(db.Text, nullable=True)
    impimage = db.Column(db.Text, nullable=True)
    expimage = db.Column(db.Text, nullable=True)
    genimage = db.Column(db.Text, nullable=True)
    contracted_load = db.Column(db.Text, nullable=True)
    days_billed = db.Column(db.Text, nullable=True)
    fixed_charges = db.Column(db.Text, nullable=True)
    consumption_charges = db.Column(db.Text, nullable=True)
    fppca = db.Column(db.Text, nullable=True)
    mc_tax = db.Column(db.Text, nullable=True)
    elect_duty = db.Column(db.Text, nullable=True)
    other_charges = db.Column(db.Text, nullable=True)
    total_bill = db.Column(db.Text, nullable=True)
    imported_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=True)

    def to_dict(self):
        return {
            "id": self.id,
            "createdatstamp": self.createdatstamp,
            "uid_no": self.uid_no,
            "installation_number": self.installation_number,
            "meter_no": self.meter_no,
            "meter_code": self.meter_code,
            "group": self.group,
            "groupledger": self.groupledger,
            "consumername": self.consumername,
            "mobile_no": self.mobile_no,
            "reading_date": self.reading_date,
            "category": self.category,
            "bill_cycle": self.bill_cycle,
            "kvah_flag": self.kvah_flag,
            "village_city": self.village_city,
            "billflag": self.billflag,
            "division": self.division,
            "subdivision": self.subdivision,
            "sector": self.sector,
            "ledger": self.ledger,
            "houseno": self.houseno,
            "lon": self.lon,
            "lat": self.lat,
            "geolocation": self.geolocation,
            "mr_name": self.mr_name,
            "mr_mobile_no": self.mr_mobile_no,
            "mr_id": self.mr_id,
            "agency": self.agency,
            "prev_meter_code": self.prev_meter_code,
            "prev_reading_kwh": self.prev_reading_kwh,
            "prev_date": self.prev_date,
            "flagchange": self.flagchange,
            "provisionalflag": self.provisionalflag,
            "bigimage": self.bigimage,
            "kwh_scan_value": self.kwh_scan_value,
            "kvah_reading": self.kvah_reading,
            "kvah_image": self.kvah_image,
            "kva_reading": self.kva_reading,
            "kvah_imp_reading": self.kvah_imp_reading,
            "kvah_exp_reading": self.kvah_exp_reading,
            "kvah_gen_reading": self.kvah_gen_reading,
            "kvah_imp_image": self.kvah_imp_image,
            "kvah_exp_image": self.kvah_exp_image,
            "kvah_gen_image": self.kvah_gen_image,
            "kva_image": self.kva_image,
            "kw_image": self.kw_image,
            "kwh_image": self.kwh_image,
            "kw_reading": self.kw_reading,
            "kwh_reading": self.kwh_reading,
            "reading_type": self.reading_type,
            "validationstatus": self.validationstatus,
            "connstatus": self.connstatus,
            "month": self.month,
            "analysis_remark": self.analysis_remark,
            "status": self.status,
            "abnormality_status": self.abnormality_status,
            "solarflag": self.solarflag,
            "prev_kwh_exp": self.prev_kwh_exp,
            "impreading": self.impreading,
            "expreading": self.expreading,
            "genreading": self.genreading,
            "impimage": self.impimage,
            "expimage": self.expimage,
            "genimage": self.genimage,
            "contracted_load": self.contracted_load,
            "days_billed": self.days_billed,
            "fixed_charges": self.fixed_charges,
            "consumption_charges": self.consumption_charges,
            "fppca": self.fppca,
            "mc_tax": self.mc_tax,
            "elect_duty": self.elect_duty,
            "other_charges": self.other_charges,
            "total_bill": self.total_bill,
            "imported_at": self.imported_at.isoformat() if self.imported_at else None
        }
