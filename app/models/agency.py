from datetime import datetime
from app.extensions import db

class Agency(db.Model):
    __tablename__ = 'agency'

    agency_id = db.Column(db.Integer, primary_key=True)
    agency_name = db.Column(db.String(100), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=True)

    def to_dict(self) -> dict:
        return {
            "agency_id": self.agency_id,
            "agency_name": self.agency_name,
            "created_at": self.created_at.isoformat() if self.created_at else None
        }
