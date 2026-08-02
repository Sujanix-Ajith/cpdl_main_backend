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

class MeterReading(db.Model):
    __tablename__ = 'meter_readings'

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    consumer_no = db.Column(db.String(50), db.ForeignKey('consumer_master.consumer_no'), nullable=False, index=True)
    previous_reading = db.Column(db.String(100), nullable=True)
    current_reading = db.Column(db.String(100), nullable=True)
    units = db.Column(db.String(100), nullable=True)
    image_path = db.Column(db.String(255), nullable=True)
    ocr_reading = db.Column(db.String(100), nullable=True)
    manual_reading = db.Column(db.String(100), nullable=True)
    latitude = db.Column(db.String(100), nullable=True)
    longitude = db.Column(db.String(100), nullable=True)
    reading_time = db.Column(db.DateTime, default=datetime.utcnow, nullable=False, index=True)
    meter_reader = db.Column(db.String(100), nullable=False, default='SYSTEM')
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "consumer_no": self.consumer_no,
            "previous_reading": _safe_float(self.previous_reading, 0.0),
            "current_reading": _safe_float(self.current_reading, 0.0),
            "units": _safe_float(self.units, 0.0),
            "image_path": self.image_path,
            "ocr_reading": _safe_float(self.ocr_reading, None),
            "manual_reading": _safe_float(self.manual_reading, None),
            "latitude": _safe_float(self.latitude, None),
            "longitude": _safe_float(self.longitude, None),
            "reading_time": self.reading_time.isoformat() if self.reading_time else None,
            "meter_reader": self.meter_reader,
            "created_at": self.created_at.isoformat() if self.created_at else None
        }
