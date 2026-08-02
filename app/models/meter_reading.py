from datetime import datetime
from decimal import Decimal
from app.extensions import db

class MeterReading(db.Model):
    __tablename__ = 'meter_readings'

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    consumer_no = db.Column(db.String(50), db.ForeignKey('consumer_master.consumer_no'), nullable=False, index=True)
    previous_reading = db.Column(db.Numeric(12, 2), nullable=False)
    current_reading = db.Column(db.Numeric(12, 2), nullable=False)
    units = db.Column(db.Numeric(12, 2), nullable=False)
    image_path = db.Column(db.String(255), nullable=True)
    ocr_reading = db.Column(db.Numeric(12, 2), nullable=True)
    manual_reading = db.Column(db.Numeric(12, 2), nullable=True)
    latitude = db.Column(db.Float, nullable=True)
    longitude = db.Column(db.Float, nullable=True)
    reading_time = db.Column(db.DateTime, default=datetime.utcnow, nullable=False, index=True)
    meter_reader = db.Column(db.String(100), nullable=False, default='SYSTEM')
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "consumer_no": self.consumer_no,
            "previous_reading": float(self.previous_reading) if self.previous_reading is not None else 0.0,
            "current_reading": float(self.current_reading) if self.current_reading is not None else 0.0,
            "units": float(self.units) if self.units is not None else 0.0,
            "image_path": self.image_path,
            "ocr_reading": float(self.ocr_reading) if self.ocr_reading is not None else None,
            "manual_reading": float(self.manual_reading) if self.manual_reading is not None else None,
            "latitude": self.latitude,
            "longitude": self.longitude,
            "reading_time": self.reading_time.isoformat() if self.reading_time else None,
            "meter_reader": self.meter_reader,
            "created_at": self.created_at.isoformat() if self.created_at else None
        }
