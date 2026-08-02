from typing import Optional, List, Dict, Any
from sqlalchemy import func
from app.extensions import db
from app.models.bill import BillHeader, BillDetail
from app.models.electricity_bill import ElectricityBill

class BillRepository:
    """Repository pattern for BillHeader, BillDetail, and ElectricityBill persistence."""

    def generate_next_bill_number(self) -> str:
        """Generates sequential bill numbers, e.g. CPDL000001."""
        latest_bill = BillHeader.query.order_by(BillHeader.created_at.desc()).first()
        if not latest_bill or not latest_bill.bill_number.startswith("CPDL"):
            next_num = 1
        else:
            try:
                numeric_part = int(latest_bill.bill_number.replace("CPDL", ""))
                next_num = numeric_part + 1
            except ValueError:
                next_num = 1
        return f"CPDL{next_num:06d}"

    def create_bill(self, header: BillHeader, details: List[BillDetail], e_bill: Optional[ElectricityBill] = None) -> BillHeader:
        """Saves BillHeader, itemized BillDetail, and ElectricityBill entries atomically."""
        db.session.add(header)
        for detail in details:
            db.session.add(detail)
        if e_bill:
            db.session.add(e_bill)
        db.session.commit()
        return header

    def get_by_number(self, bill_number: str) -> Optional[BillHeader]:
        return BillHeader.query.filter_by(bill_number=str(bill_number)).first()

    def get_by_consumer(self, consumer_no: str) -> List[BillHeader]:
        return BillHeader.query.filter_by(consumer_no=str(consumer_no))\
            .order_by(BillHeader.billing_date.desc()).all()

    def update_pdf_path(self, bill_number: str, pdf_path: str) -> None:
        header = self.get_by_number(bill_number)
        if header:
            header.pdf_path = pdf_path
            db.session.commit()

    # ElectricityBill repository methods
    def create_electricity_bill(self, bill: ElectricityBill) -> ElectricityBill:
        db.session.add(bill)
        db.session.commit()
        return bill

    def get_electricity_bill_by_id(self, bill_id: int) -> Optional[ElectricityBill]:
        return ElectricityBill.query.get(bill_id)

    def search_electricity_bills(self, consumer_no: Optional[str] = None, bill_no: Optional[str] = None, page: int = 1, per_page: int = 20) -> Dict[str, Any]:
        query = ElectricityBill.query
        if consumer_no:
            query = query.filter(ElectricityBill.consumer_no == str(consumer_no))
        if bill_no:
            query = query.filter(ElectricityBill.bill_no == str(bill_no))

        pagination = query.order_by(ElectricityBill.created_at.desc()).paginate(page=page, per_page=per_page, error_out=False)
        return {
            "items": [item.to_dict() for item in pagination.items],
            "total": pagination.total,
            "page": pagination.page,
            "pages": pagination.pages,
            "per_page": pagination.per_page
        }
