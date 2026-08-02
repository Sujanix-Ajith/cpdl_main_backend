from typing import List, Optional, Any, Dict
from sqlalchemy import text
from app.extensions import db
from app.models.meter_reading import MeterReading

class MeterReadingRepository:
    """Repository pattern for MeterReading entity."""

    def create(self, reading: MeterReading) -> MeterReading:
        db.session.add(reading)
        db.session.commit()
        return reading

    def get_by_consumer(self, consumer_no: str, meter_no: Optional[str] = None) -> List[Dict[str, Any]]:
        search_val = str(consumer_no).strip()
        search_meter = str(meter_no).strip() if meter_no else ""
        clean_val = search_val.replace(" ", "").lower()
        clean_meter = search_meter.replace(" ", "").lower()

        # Try meter_reading table first
        for table_name in ["meter_reading", "meter_readings"]:
            try:
                sql = text(f"""
                    SELECT * FROM {table_name} 
                    WHERE LOWER(REPLACE(uid_no, ' ', '')) = :clean_val 
                       OR LOWER(REPLACE(consumer_no, ' ', '')) = :clean_val
                       OR (:clean_meter != '' AND LOWER(REPLACE(meter_no, ' ', '')) = :clean_meter)
                    ORDER BY reading_id DESC
                """)
                result = db.session.execute(sql, {"clean_val": clean_val, "clean_meter": clean_meter}).fetchall()
                readings = [dict(row._mapping) for row in result]
                if readings:
                    return readings
            except Exception:
                pass

        try:
            orm_readings = MeterReading.query.filter(
                (MeterReading.consumer_no == search_val) | (MeterReading.uid_no == search_val)
            ).all()
            if orm_readings:
                return [r.to_dict() for r in orm_readings]
        except Exception:
            pass

        return []

    def get_latest_by_consumer(self, consumer_no: str, meter_no: Optional[str] = None) -> Optional[Dict[str, Any]]:
        readings = self.get_by_consumer(consumer_no, meter_no)
        return readings[0] if readings else None
