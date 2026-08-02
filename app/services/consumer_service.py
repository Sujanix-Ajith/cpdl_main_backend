import os
import pandas as pd
from decimal import Decimal
from typing import Dict, Any
from app.repositories.consumer_repository import ConsumerRepository
from app.repositories.meter_reading_repository import MeterReadingRepository
from app.models.consumer import ConsumerMaster
from app.utils.errors import NotFoundError, ValidationError, ConflictError
from datetime import datetime

class ConsumerService:
    """Service layer for Consumer Master logic."""

    def __init__(self, consumer_repo: ConsumerRepository = None, meter_reading_repo: MeterReadingRepository = None):
        self.consumer_repo = consumer_repo or ConsumerRepository()
        self.meter_reading_repo = meter_reading_repo or MeterReadingRepository()

    def process_file_upload(self, file) -> Dict[str, Any]:
        """Parse CSV or Excel file and load Consumer Master records."""
        filename = file.filename.lower()
        
        try:
            if filename.endswith('.csv'):
                df = pd.read_csv(file)
            elif filename.endswith(('.xls', '.xlsx')):
                df = pd.read_excel(file)
            else:
                raise ValidationError("Invalid file format. Please upload CSV or Excel (.xlsx/.xls) file.")
        except Exception as e:
            if isinstance(e, ValidationError):
                raise e
            raise ValidationError(f"Error reading upload file: {str(e)}")

        df.columns = [str(col).strip().lower().replace(" ", "_") for col in df.columns]

        required_columns = ["consumer_no", "consumer_name", "meter_no"]
        for col in required_columns:
            if col not in df.columns:
                raise ValidationError(f"Missing required column in file: '{col}'")

        consumers = []
        skipped = 0

        for idx, row in df.iterrows():
            consumer_no = str(row.get("consumer_no", "")).strip()
            if not consumer_no or consumer_no.lower() == "nan":
                skipped += 1
                continue

            raw_cat = str(row.get("tariff_category", "")).strip() if pd.notna(row.get("tariff_category")) else ""
            if "tariff_category" in df.columns and not raw_cat:
                raise ValidationError(f"Row {idx+1}: tariff_category cannot be empty.")
            
            tariff_cat = raw_cat if raw_cat else "LTDS-II"

            consumer = ConsumerMaster(
                consumer_no=consumer_no,
                consumer_name=str(row.get("consumer_name", "")).strip(),
                address=str(row.get("address", "")) if pd.notna(row.get("address")) else None,
                meter_no=str(row.get("meter_no", "")).strip(),
                tariff_category=tariff_cat,
                previous_reading=Decimal(str(row.get("previous_reading", 0.0) if pd.notna(row.get("previous_reading")) else 0.0)),
                energy_rate=Decimal(str(row.get("energy_rate", 5.50) if pd.notna(row.get("energy_rate")) else 5.50)),
                fixed_charge=Decimal(str(row.get("fixed_charge", 100.0) if pd.notna(row.get("fixed_charge")) else 100.0)),
                electricity_duty_percent=Decimal(str(row.get("electricity_duty_percent", 5.0) if pd.notna(row.get("electricity_duty_percent")) else 5.0)),
                fppca_rate=Decimal(str(row.get("fppca_rate", 0.25) if pd.notna(row.get("fppca_rate")) else 0.25)),
                mc_tax=Decimal(str(row.get("mc_tax", 10.0) if pd.notna(row.get("mc_tax")) else 10.0)),
                arrears=Decimal(str(row.get("arrears", 0.0) if pd.notna(row.get("arrears")) else 0.0)),
                interest=Decimal(str(row.get("interest", 0.0) if pd.notna(row.get("interest")) else 0.0)),
                adjustment=Decimal(str(row.get("adjustment", 0.0) if pd.notna(row.get("adjustment")) else 0.0)),
                prompt_payment_rebate=Decimal(str(row.get("prompt_payment_rebate", 20.0) if pd.notna(row.get("prompt_payment_rebate")) else 20.0)),
                delayed_payment_surcharge=Decimal(str(row.get("delayed_payment_surcharge", 50.0) if pd.notna(row.get("delayed_payment_surcharge")) else 50.0)),
                status=str(row.get("status", "ACTIVE")).strip().upper() if pd.notna(row.get("status")) else "ACTIVE"
            )
            consumers.append(consumer)

        if not consumers:
            raise ValidationError("No valid consumer records found in uploaded file.")

        saved_count = self.consumer_repo.bulk_upsert(consumers)

        return {
            "success": True,
            "message": f"Successfully processed {saved_count} records. (Skipped: {skipped})",
            "total_processed": saved_count,
            "skipped": skipped
        }

    def get_consumer_master(self, page: int, per_page: int, search: str, status: str, tariff_category: str = None) -> Dict[str, Any]:
        items, total = self.consumer_repo.get_paginated(
            page=page, 
            per_page=per_page, 
            search=search, 
            status=status, 
            tariff_category=tariff_category
        )
        
        total_pages = (total + per_page - 1) // per_page if total > 0 else 0

        return {
            "success": True,
            "data": [item.to_dict() for item in items],
            "pagination": {
                "page": page,
                "per_page": per_page,
                "total_records": total,
                "total_pages": total_pages
            }
        }

    def create_consumer(self, data: dict) -> Dict[str, Any]:
        consumer_no = str(data["consumer_no"]).strip()
        existing = self.consumer_repo.get_by_consumer_no(consumer_no)
        if existing:
            raise ConflictError(f"Consumer with consumer_no '{consumer_no}' already exists")

        consumer = ConsumerMaster(
            consumer_no=consumer_no,
            consumer_name=data["consumer_name"],
            address=data.get("address"),
            meter_no=data["meter_no"],
            tariff_category=data.get("tariff_category", "LTDS-II"),
            previous_reading=Decimal(str(data.get("previous_reading", "0.00"))),
            energy_rate=Decimal(str(data.get("energy_rate", "5.5000"))),
            fixed_charge=Decimal(str(data.get("fixed_charge", "100.00"))),
            electricity_duty_percent=Decimal(str(data.get("electricity_duty_percent", "5.00"))),
            fppca_rate=Decimal(str(data.get("fppca_rate", "0.2500"))),
            mc_tax=Decimal(str(data.get("mc_tax", "10.00"))),
            arrears=Decimal(str(data.get("arrears", "0.00"))),
            interest=Decimal(str(data.get("interest", "0.00"))),
            adjustment=Decimal(str(data.get("adjustment", "0.00"))),
            prompt_payment_rebate=Decimal(str(data.get("prompt_payment_rebate", "20.00"))),
            delayed_payment_surcharge=Decimal(str(data.get("delayed_payment_surcharge", "50.00"))),
            status=data.get("status", "ACTIVE")
        )
        self.consumer_repo.create(consumer)

        return {
            "success": True,
            "message": "Consumer created successfully",
            "consumer": consumer.to_dict()
        }

    def get_consumer_by_no(self, consumer_no: str) -> Dict[str, Any]:
        consumer = self.consumer_repo.get_by_consumer_no(consumer_no)
        if not consumer:
            raise NotFoundError(f"Consumer with consumer_no '{consumer_no}' not found")
        
        if isinstance(consumer, dict):
            consumer_dict = dict(consumer)
        elif hasattr(consumer, 'to_dict'):
            consumer_dict = consumer.to_dict()
        else:
            consumer_dict = dict(consumer)

        # Convert Decimal or non-serializable fields in consumer_dict
        for k, v in list(consumer_dict.items()):
            if isinstance(v, Decimal):
                consumer_dict[k] = float(v)
            elif isinstance(v, datetime):
                consumer_dict[k] = v.isoformat()

        if "consumer_no" not in consumer_dict and "uid_no" in consumer_dict:
            consumer_dict["consumer_no"] = consumer_dict["uid_no"]

        u_no = consumer_dict.get("uid_no") or consumer_dict.get("consumer_no") or consumer_no
        m_no = consumer_dict.get("meter_no")
        
        readings = self.meter_reading_repo.get_by_consumer(u_no, meter_no=m_no)
        if not readings and consumer_dict.get("consumer_no") and consumer_dict.get("consumer_no") != u_no:
            readings = self.meter_reading_repo.get_by_consumer(consumer_dict.get("consumer_no"), meter_no=m_no)
            
        formatted_readings = []
        for r in readings:
            if isinstance(r, dict):
                rd = dict(r)
            elif hasattr(r, 'to_dict'):
                rd = r.to_dict()
            else:
                rd = {}

            formatted_readings.append({
                "reading_id": rd.get("reading_id") or rd.get("id") or 1,
                "uid_no": str(rd.get("uid_no") or u_no),
                "consumer_no": str(rd.get("consumer_no") or u_no),
                "mr_id": rd.get("mr_id") or rd.get("meter_reader") or "RAJINDER KAUR BD",
                "createdatstamp": str(rd.get("createdatstamp") or rd.get("created_at") or consumer_dict.get("created_at") or ""),
                "reading_date": str(rd.get("reading_date") or rd.get("reading_time") or consumer_dict.get("reading_date") or ""),
                "prev_date": str(rd.get("prev_date")) if rd.get("prev_date") else (str(consumer_dict.get("prev_date")) if consumer_dict.get("prev_date") else None),
                "kwh_reading": float(rd.get("kwh_reading")) if rd.get("kwh_reading") is not None else float(rd.get("current_reading") or consumer_dict.get("kwh_reading") or 0.0),
                "kvah_reading": float(rd.get("kvah_reading")) if rd.get("kvah_reading") is not None else (float(consumer_dict["kvah_reading"]) if consumer_dict.get("kvah_reading") is not None else None),
                "kva_reading": float(rd.get("kva_reading")) if rd.get("kva_reading") is not None else (float(consumer_dict["kva_reading"]) if consumer_dict.get("kva_reading") is not None else None),
                "kw_reading": float(rd.get("kw_reading")) if rd.get("kw_reading") is not None else (float(consumer_dict["kw_reading"]) if consumer_dict.get("kw_reading") is not None else None),
                "imp_reading": float(rd.get("imp_reading")) if rd.get("imp_reading") is not None else None,
                "exp_reading": float(rd.get("exp_reading")) if rd.get("exp_reading") is not None else None,
                "gen_reading": float(rd.get("gen_reading")) if rd.get("gen_reading") is not None else None,
                "prev_reading_kwh": float(rd.get("prev_reading_kwh")) if rd.get("prev_reading_kwh") is not None else float(rd.get("previous_reading") or consumer_dict.get("prev_reading_kwh") or 0.0),
                "reading_type": rd.get("reading_type") or "OCR",
                "validation_status": rd.get("validation_status") or "OK",
                "conn_status": rd.get("conn_status") or "Live",
                "month": rd.get("month") or "Monthly",
                "status": rd.get("status") or "Active",
                "abnormality_status": rd.get("abnormality_status") or "Everything is Ok",
                "kwh_image_url": rd.get("kwh_image_url") or rd.get("image_url") or f"https://mrdt.s3.ap-south-1.amazonaws.com/MeterReading/CPDL/{u_no}/reading.jpg"
            })

        if not formatted_readings:
            kwh_val = float(consumer_dict.get("kwh_reading")) if consumer_dict.get("kwh_reading") is not None else None
            prev_kwh_val = float(consumer_dict.get("prev_reading_kwh")) if consumer_dict.get("prev_reading_kwh") is not None else None
            
            if kwh_val is not None or consumer_dict.get("reading_date"):
                reading_entry = {
                    "reading_id": 1,
                    "uid_no": str(u_no),
                    "consumer_no": str(u_no),
                    "mr_id": "RAJINDER KAUR BD",
                    "createdatstamp": str(consumer_dict.get("created_at") or consumer_dict.get("reading_date") or ""),
                    "reading_date": str(consumer_dict.get("reading_date") or ""),
                    "prev_date": str(consumer_dict.get("prev_date")) if consumer_dict.get("prev_date") else None,
                    "kwh_reading": kwh_val if kwh_val is not None else 0.0,
                    "kvah_reading": float(consumer_dict["kvah_reading"]) if consumer_dict.get("kvah_reading") is not None else None,
                    "kva_reading": float(consumer_dict["kva_reading"]) if consumer_dict.get("kva_reading") is not None else None,
                    "kw_reading": float(consumer_dict["kw_reading"]) if consumer_dict.get("kw_reading") is not None else None,
                    "imp_reading": None,
                    "exp_reading": None,
                    "gen_reading": None,
                    "prev_reading_kwh": prev_kwh_val if prev_kwh_val is not None else float(consumer_dict.get("previous_reading") or 0.0),
                    "reading_type": "OCR",
                    "validation_status": "OK",
                    "conn_status": "Live",
                    "month": "Monthly",
                    "status": "Active",
                    "abnormality_status": "Everything is Ok",
                    "kwh_image_url": f"https://mrdt.s3.ap-south-1.amazonaws.com/MeterReading/CPDL/{u_no}/reading.jpg"
                }
                formatted_readings = [reading_entry]
            
        consumer_dict["meter_readings"] = formatted_readings

        return {
            "success": True,
            "consumer": consumer_dict
        }

    def update_consumer(self, consumer_no: str, data: dict) -> Dict[str, Any]:
        consumer = self.consumer_repo.get_by_consumer_no(consumer_no)
        if not consumer:
            raise NotFoundError(f"Consumer with consumer_no '{consumer_no}' not found")

        for key, value in data.items():
            if hasattr(consumer, key) and value is not None:
                if key in [
                    "previous_reading", "energy_rate", "fixed_charge", 
                    "electricity_duty_percent", "fppca_rate", "mc_tax", 
                    "arrears", "interest", "adjustment", "prompt_payment_rebate", 
                    "delayed_payment_surcharge"
                ]:
                    setattr(consumer, key, Decimal(str(value)))
                else:
                    setattr(consumer, key, value)

        self.consumer_repo.update(consumer)

        return {
            "success": True,
            "message": "Consumer updated successfully",
            "consumer": consumer.to_dict()
        }

    def delete_consumer(self, consumer_no: str) -> Dict[str, Any]:
        consumer = self.consumer_repo.get_by_consumer_no(consumer_no)
        if not consumer:
            raise NotFoundError(f"Consumer with consumer_no '{consumer_no}' not found")

        self.consumer_repo.delete(consumer)

        return {
            "success": True,
            "message": f"Consumer '{consumer_no}' deleted successfully"
        }
