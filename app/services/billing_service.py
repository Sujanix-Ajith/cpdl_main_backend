from decimal import Decimal
from datetime import datetime, date
from typing import Dict, Any
from flask import current_app
from app.repositories.consumer_repository import ConsumerRepository
from app.repositories.meter_reading_repository import MeterReadingRepository
from app.repositories.bill_repository import BillRepository
from app.services.billing_engine import BillingEngine
from app.models.meter_reading import MeterReading
from app.models.bill import BillHeader, BillDetail
from app.models.electricity_bill import ElectricityBill
from app.utils.pdf_generator import PDFBillGenerator
from app.utils.errors import NotFoundError, ValidationError

class BillingService:
    """Service orchestrating Bill Generation, Persistence, and PDF Export."""

    def __init__(
        self,
        consumer_repo: ConsumerRepository = None,
        reading_repo: MeterReadingRepository = None,
        bill_repo: BillRepository = None,
        engine: BillingEngine = None
    ):
        self.consumer_repo = consumer_repo or ConsumerRepository()
        self.reading_repo = reading_repo or MeterReadingRepository()
        self.bill_repo = bill_repo or BillRepository()
        self.engine = engine or BillingEngine()

    def generate_bill_for_consumer(self, data: dict, username: str = "SYSTEM") -> Dict[str, Any]:
        consumer_no = str(data["consumer_no"])
        current_reading = Decimal(str(data["current_reading"]))

        # Step 1: Find Consumer
        consumer = self.consumer_repo.get_by_consumer_no(consumer_no)
        if not consumer:
            raise NotFoundError(f"Consumer with consumer_no '{consumer_no}' not found in Consumer Master")

        # Step 2 & 3: Run Billing Engine Calculations
        calc = self.engine.generate_bill(consumer, current_reading)

        # Step 4: Store Meter Reading
        previous_reading = Decimal(str(consumer.previous_reading or '0.00'))
        reading = MeterReading(
            consumer_no=consumer_no,
            previous_reading=previous_reading,
            current_reading=current_reading,
            units=calc["units"],
            image_path=data.get("image_path"),
            ocr_reading=Decimal(str(data["ocr_reading"])) if data.get("ocr_reading") is not None else None,
            manual_reading=Decimal(str(data["manual_reading"])) if data.get("manual_reading") is not None else None,
            latitude=data.get("latitude"),
            longitude=data.get("longitude"),
            reading_time=datetime.utcnow(),
            meter_reader=username
        )
        self.reading_repo.create(reading)

        # Update Consumer's Previous Reading for future cycles
        consumer.previous_reading = current_reading
        self.consumer_repo.update(consumer)

        billing_date_dt = datetime.utcnow()
        billing_date_d = date.today()
        if data.get("billing_date"):
            try:
                billing_date_dt = datetime.strptime(str(data["billing_date"]), "%Y-%m-%d")
                billing_date_d = billing_date_dt.date()
            except Exception:
                pass

        due_date_d = None
        if data.get("due_date"):
            try:
                due_date_d = datetime.strptime(str(data["due_date"]), "%Y-%m-%d").date()
            except Exception:
                pass

        # Step 5: Store Bill Header and Bill Details
        bill_number = self.bill_repo.generate_next_bill_number()

        header = BillHeader(
            bill_number=bill_number,
            consumer_no=consumer.consumer_no,
            consumer_name=consumer.consumer_name,
            billing_date=billing_date_dt,
            previous_reading=previous_reading,
            current_reading=current_reading,
            units=calc["units"],
            total_bill=calc["total_bill"],
            pdf_path=f"generated_bills/{bill_number}.pdf",
            created_at=datetime.utcnow()
        )

        details = []
        for item in calc["charge_items"]:
            details.append(BillDetail(
                bill_number=bill_number,
                charge_name=item["charge_name"],
                amount=item["amount"]
            ))

        breakdown = calc.get("breakdown", {})
        e_bill = ElectricityBill(
            utility_name="Central Power Distribution Limited (CPDL)",
            document_type="Electricity Bill",
            bill_month=billing_date_dt.strftime("%B %Y"),
            bill_date=billing_date_d,
            print_datetime=datetime.utcnow(),
            consumer_name=consumer.consumer_name,
            consumer_no=consumer.consumer_no,
            bill_no=bill_number,
            address={"address": consumer.address} if consumer.address else None,
            tariff_category=consumer.tariff_category,
            connection_status=consumer.status,
            meter_no=consumer.meter_no,
            prev_reading_date=billing_date_d,
            curr_reading_date=billing_date_d,
            prev_reading_kwh=previous_reading,
            curr_reading_kwh=current_reading,
            units_import_kwh=calc["units"],
            energy_charges=breakdown.get("energy_charge", Decimal('0.00')),
            fixed_charges=breakdown.get("fixed_charge", Decimal('0.00')),
            electricity_duty=breakdown.get("electricity_duty", Decimal('0.00')),
            municipal_tax=breakdown.get("mc_tax", Decimal('0.00')),
            fppca_adj=breakdown.get("fppca", Decimal('0.00')),
            total_charges=calc["total_bill"],
            current_bill=calc["total_bill"],
            arrears=breakdown.get("arrears", Decimal('0.00')),
            net_payable=calc["total_bill"],
            due_date_cash=due_date_d,
            created_at=datetime.utcnow()
        )

        self.bill_repo.create_bill(header, details, e_bill=e_bill)

        # Update MR Assignment status for this consumer
        try:
            from app.models.mr_assignment import MRAssignment
            from app.extensions import db
            assignments = MRAssignment.query.filter(
                (MRAssignment.uid_no == consumer_no) | (MRAssignment.uid_no == str(consumer.uid_no))
            ).all()
            for assign in assignments:
                assign.status = 'COMPLETED'
                assign.billing_status = 'COMPLETED'
            db.session.commit()
        except Exception as ex:
            print(f"Notice: could not update MRAssignment status: {ex}")

        # Step 6: Generate PDF File
        bill_data_for_pdf = header.to_dict()
        bill_data_for_pdf["tariff_category"] = consumer.tariff_category
        bill_data_for_pdf["address"] = consumer.address
        bill_data_for_pdf["meter_no"] = consumer.meter_no
        pdf_dir = current_app.config["GENERATED_BILLS_FOLDER"]
        
        try:
            pdf_path = PDFBillGenerator.generate_bill_pdf(bill_data_for_pdf, pdf_dir)
        except Exception as e:
            # Non-blocking PDF error fallback
            print(f"Warning: PDF Generation failed: {e}")

        # Step 7: Return Expected Response Format
        return {
            "success": True,
            "bill_number": bill_number,
            "consumer_name": consumer.consumer_name,
            "total_bill": float(calc["total_bill"]),
            "pdf_url": f"generated_bills/{bill_number}.pdf",
            "bill_details": header.to_dict(),
            "electricity_bill": e_bill.to_dict() if e_bill else None
        }

    def get_bill_by_number(self, bill_number: str) -> Dict[str, Any]:
        header = self.bill_repo.get_by_number(bill_number)
        if not header:
            raise NotFoundError(f"Bill '{bill_number}' not found")
        return {
            "success": True,
            "bill": header.to_dict()
        }

    def get_bills_by_consumer(self, consumer_no: str) -> Dict[str, Any]:
        consumer = self.consumer_repo.get_by_consumer_no(consumer_no)
        if not consumer:
            raise NotFoundError(f"Consumer '{consumer_no}' not found")

        bills = self.bill_repo.get_by_consumer(consumer_no)
        return {
            "success": True,
            "consumer_no": consumer_no,
            "bills": [b.to_dict() for b in bills]
        }

    def create_electricity_bill_record(self, data: dict) -> Dict[str, Any]:
        e_bill = ElectricityBill()
        for key, val in data.items():
            if hasattr(e_bill, key) and key not in ['id', 'created_at', 'updated_at']:
                setattr(e_bill, key, val)
        e_bill = self.bill_repo.create_electricity_bill(e_bill)
        return {
            "success": True,
            "message": "Electricity bill record created successfully",
            "electricity_bill": e_bill.to_dict()
        }

    def get_electricity_bill_by_id(self, bill_id: int) -> Dict[str, Any]:
        e_bill = self.bill_repo.get_electricity_bill_by_id(bill_id)
        if not e_bill:
            raise NotFoundError(f"Electricity bill with ID {bill_id} not found")
        return {
            "success": True,
            "electricity_bill": e_bill.to_dict()
        }

    def list_electricity_bills(self, consumer_no: str = None, bill_no: str = None, page: int = 1, per_page: int = 20) -> Dict[str, Any]:
        result = self.bill_repo.search_electricity_bills(consumer_no=consumer_no, bill_no=bill_no, page=page, per_page=per_page)
        result["success"] = True
        return result
