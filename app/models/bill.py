from datetime import datetime
from decimal import Decimal
from app.extensions import db

class BillHeader(db.Model):
    __tablename__ = 'bill_header'

    bill_number = db.Column(db.String(50), primary_key=True, index=True)
    consumer_no = db.Column(db.String(50), db.ForeignKey('consumer_master.consumer_no'), nullable=False, index=True)
    consumer_name = db.Column(db.String(150), nullable=False)
    billing_date = db.Column(db.DateTime, default=datetime.utcnow, nullable=False, index=True)
    previous_reading = db.Column(db.Numeric(12, 2), nullable=False)
    current_reading = db.Column(db.Numeric(12, 2), nullable=False)
    units = db.Column(db.Numeric(12, 2), nullable=False)
    total_bill = db.Column(db.Numeric(12, 2), nullable=False)
    pdf_path = db.Column(db.String(255), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

    # Relationship to BillDetails
    details = db.relationship('BillDetail', backref='header', lazy='joined', cascade='all, delete-orphan')

    def to_dict(self) -> dict:
        return {
            "bill_number": self.bill_number,
            "consumer_no": self.consumer_no,
            "consumer_name": self.consumer_name,
            "billing_date": self.billing_date.isoformat() if self.billing_date else None,
            "previous_reading": float(self.previous_reading) if self.previous_reading is not None else 0.0,
            "current_reading": float(self.current_reading) if self.current_reading is not None else 0.0,
            "units": float(self.units) if self.units is not None else 0.0,
            "total_bill": float(self.total_bill) if self.total_bill is not None else 0.0,
            "pdf_path": self.pdf_path,
            "pdf_url": f"api/billing/pdf/{self.bill_number}" if self.pdf_path else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "details": [detail.to_dict() for detail in self.details] if self.details else []
        }

class BillDetail(db.Model):
    __tablename__ = 'bill_details'

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    bill_number = db.Column(db.String(50), db.ForeignKey('bill_header.bill_number'), nullable=False, index=True)
    charge_name = db.Column(db.String(100), nullable=False)
    amount = db.Column(db.Numeric(12, 2), nullable=False)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "bill_number": self.bill_number,
            "charge_name": self.charge_name,
            "amount": float(self.amount) if self.amount is not None else 0.0
        }
