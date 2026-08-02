from typing import Optional, List, Tuple, Any, Dict
from sqlalchemy import or_, text
from app.extensions import db
from app.models.consumer import ConsumerMaster

class ConsumerRepository:
    """Repository for Consumer Master persistence."""

    def get_by_consumer_no(self, consumer_no: str) -> Any:
        search_val = str(consumer_no).strip()
        clean_val = search_val.replace(" ", "").lower()

        # Try raw SQL query first to capture all dynamic columns in the DB table
        try:
            sql = text("""
                SELECT * FROM consumer 
                WHERE LOWER(REPLACE(uid_no, ' ', '')) = :clean_val 
                   OR LOWER(REPLACE(meter_no, ' ', '')) = :clean_val
                LIMIT 1
            """)
            result = db.session.execute(sql, {"clean_val": clean_val}).fetchone()
            if result:
                return dict(result._mapping)
        except Exception:
            pass

        # Fallback to ORM
        try:
            orm_c = ConsumerMaster.query.filter(
                or_(
                    ConsumerMaster.uid_no == search_val,
                    ConsumerMaster.meter_no == search_val
                )
            ).first()
            if orm_c:
                return orm_c
        except Exception:
            pass

        return None

    def get_by_meter_no(self, meter_no: str) -> Optional[ConsumerMaster]:
        return ConsumerMaster.query.filter_by(meter_no=str(meter_no)).first()

    def get_paginated(
        self, 
        page: int = 1, 
        per_page: int = 20, 
        search: Optional[str] = None, 
        status: Optional[str] = None,
        tariff_category: Optional[str] = None
    ) -> Tuple[List[ConsumerMaster], int]:
        
        query = ConsumerMaster.query

        if status:
            query = query.filter(ConsumerMaster.status == status.upper())

        if tariff_category:
            query = query.filter(ConsumerMaster.tariff_category == tariff_category)

        if search:
            search_term = f"%{search}%"
            query = query.filter(
                or_(
                    ConsumerMaster.consumer_no.ilike(search_term),
                    ConsumerMaster.consumer_name.ilike(search_term),
                    ConsumerMaster.meter_no.ilike(search_term),
                    ConsumerMaster.address.ilike(search_term),
                    ConsumerMaster.tariff_category.ilike(search_term)
                )
            )

        pagination = query.order_by(ConsumerMaster.created_at.desc()).paginate(
            page=page, 
            per_page=per_page, 
            error_out=False
        )
        return pagination.items, pagination.total

    def create(self, consumer: ConsumerMaster) -> ConsumerMaster:
        db.session.add(consumer)
        db.session.commit()
        return consumer

    def bulk_upsert(self, consumers: List[ConsumerMaster]) -> int:
        count = 0
        for c in consumers:
            existing = self.get_by_consumer_no(c.consumer_no)
            if existing:
                existing.consumer_name = c.consumer_name
                existing.address = c.address
                existing.meter_no = c.meter_no
                existing.tariff_category = c.tariff_category
                existing.previous_reading = c.previous_reading
                existing.energy_rate = c.energy_rate
                existing.fixed_charge = c.fixed_charge
                existing.electricity_duty_percent = c.electricity_duty_percent
                existing.fppca_rate = c.fppca_rate
                existing.mc_tax = c.mc_tax
                existing.arrears = c.arrears
                existing.interest = c.interest
                existing.adjustment = c.adjustment
                existing.prompt_payment_rebate = c.prompt_payment_rebate
                existing.delayed_payment_surcharge = c.delayed_payment_surcharge
                existing.status = c.status
            else:
                db.session.add(c)
            count += 1
        db.session.commit()
        return count

    def update(self, consumer: ConsumerMaster) -> ConsumerMaster:
        db.session.commit()
        return consumer

    def delete(self, consumer: ConsumerMaster) -> None:
        db.session.delete(consumer)
        db.session.commit()
