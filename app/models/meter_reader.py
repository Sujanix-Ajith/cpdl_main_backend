from datetime import datetime
from app.extensions import db

class MeterReader(db.Model):
    __tablename__ = 'meter_reader'

    mr_id = db.Column(db.String(100), primary_key=True)
    mr_name = db.Column(db.String(200), nullable=False)
    mr_mobile = db.Column(db.String(50), nullable=True)
    agency_id = db.Column(db.Integer, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=True)

    def __init__(self, **kwargs):
        cls_cols = {c.name for c in self.__table__.columns}
        valid_kwargs = {k: v for k, v in kwargs.items() if k in cls_cols}
        super(MeterReader, self).__init__(**valid_kwargs)
        for k, v in kwargs.items():
            if k not in cls_cols:
                setattr(self, k, v)

    def to_dict(self) -> dict:
        return {
            "mr_id": self.mr_id,
            "mr_name": self.mr_name,
            "mr_mobile": self.mr_mobile,
            "agency_id": self.agency_id,
            "created_at": self.created_at.isoformat() if self.created_at else None
        }
