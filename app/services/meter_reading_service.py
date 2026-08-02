from decimal import Decimal
from datetime import datetime
from typing import Dict, Any
from app.repositories.meter_reading_repository import MeterReadingRepository
from app.repositories.consumer_repository import ConsumerRepository
from app.models.meter_reading import MeterReading
from app.utils.errors import NotFoundError, ValidationError

class MeterReadingService:
    """Service layer for Meter Reading handling."""

    def __init__(self, reading_repo: MeterReadingRepository = None, consumer_repo: ConsumerRepository = None):
        self.reading_repo = reading_repo or MeterReadingRepository()
        self.consumer_repo = consumer_repo or ConsumerRepository()

    def record_reading(self, data: dict, username: str = "SYSTEM") -> Dict[str, Any]:
        consumer_no = str(data["consumer_no"])
        consumer = self.consumer_repo.get_by_consumer_no(consumer_no)
        if not consumer:
            raise NotFoundError(f"Consumer '{consumer_no}' not found in Consumer Master")

        previous_reading = Decimal(str(consumer.previous_reading or '0.00'))
        current_reading = Decimal(str(data["current_reading"]))

        if current_reading < previous_reading:
            raise ValidationError(
                f"Current reading ({current_reading}) cannot be less than previous reading ({previous_reading})"
            )

        units = current_reading - previous_reading

        reading = MeterReading(
            consumer_no=consumer_no,
            previous_reading=previous_reading,
            current_reading=current_reading,
            units=units,
            image_path=data.get("image_path"),
            ocr_reading=Decimal(str(data["ocr_reading"])) if data.get("ocr_reading") is not None else None,
            manual_reading=Decimal(str(data["manual_reading"])) if data.get("manual_reading") is not None else None,
            latitude=data.get("latitude"),
            longitude=data.get("longitude"),
            reading_time=datetime.utcnow(),
            meter_reader=username
        )

        saved_reading = self.reading_repo.create(reading)

        # Update consumer's previous reading to the new reading
        consumer.previous_reading = current_reading
        self.consumer_repo.update(consumer)

        # Update MRAssignment status to COMPLETED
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

        return {
            "success": True,
            "message": "Meter reading recorded successfully",
            "reading": saved_reading.to_dict()
        }

    def get_readings_for_consumer(self, consumer_no: str) -> Dict[str, Any]:
        consumer = self.consumer_repo.get_by_consumer_no(consumer_no)
        if not consumer:
            raise NotFoundError(f"Consumer '{consumer_no}' not found")

        readings = self.reading_repo.get_by_consumer(consumer_no)
        return {
            "success": True,
            "consumer_no": consumer_no,
            "readings": [r.to_dict() for r in readings]
        }
