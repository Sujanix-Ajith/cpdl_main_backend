from typing import Dict, Any, List
from datetime import datetime, date
from sqlalchemy import func, cast, Date
from app.extensions import db
from app.models.bill import BillHeader, BillDetail
from app.models.consumer import ConsumerMaster
from app.models.meter_reading import MeterReading

class ReportRepository:
    """Repository pattern for Report Queries and Aggregations."""

    def get_daily_report(self, start_date: date, end_date: date, tariff_category: str = None) -> Dict[str, Any]:
        """Aggregate daily billing counts, units, and total revenue."""
        query = db.session.query(
            cast(BillHeader.billing_date, Date).label('bill_date'),
            func.count(BillHeader.bill_number).label('total_bills'),
            func.sum(BillHeader.units).label('total_units'),
            func.sum(BillHeader.total_bill).label('total_revenue')
        ).filter(
            cast(BillHeader.billing_date, Date) >= start_date,
            cast(BillHeader.billing_date, Date) <= end_date
        )

        if tariff_category:
            query = query.join(ConsumerMaster, BillHeader.consumer_no == ConsumerMaster.consumer_no).filter(ConsumerMaster.tariff_category == tariff_category)

        daily_stats = query.group_by(
            cast(BillHeader.billing_date, Date)
        ).order_by(
            cast(BillHeader.billing_date, Date).desc()
        ).all()

        results = []
        overall_bills = 0
        overall_units = 0.0
        overall_revenue = 0.0

        for row in daily_stats:
            b_date = row.bill_date.isoformat() if row.bill_date else str(date.today())
            bills_cnt = row.total_bills or 0
            u_sum = float(row.total_units or 0.0)
            r_sum = float(row.total_revenue or 0.0)

            overall_bills += bills_cnt
            overall_units += u_sum
            overall_revenue += r_sum

            results.append({
                "date": b_date,
                "total_bills": bills_cnt,
                "total_units": u_sum,
                "total_revenue": r_sum
            })

        return {
            "summary": {
                "overall_bills": overall_bills,
                "overall_units": overall_units,
                "overall_revenue": overall_revenue,
                "start_date": start_date.isoformat(),
                "end_date": end_date.isoformat()
            },
            "daily_breakdown": results
        }

    def get_monthly_report(self, year: int, tariff_category: str = None) -> Dict[str, Any]:
        """Aggregate monthly billing counts, units, and revenue for a given year."""
        # Using strftime or extract for cross-db compatibility
        query = db.session.query(
            func.strftime('%Y-%m', BillHeader.billing_date).label('month_year') if db.engine.name == 'sqlite'
            else func.to_char(BillHeader.billing_date, 'YYYY-MM').label('month_year'),
            func.count(BillHeader.bill_number).label('total_bills'),
            func.sum(BillHeader.units).label('total_units'),
            func.sum(BillHeader.total_bill).label('total_revenue')
        ).filter(
            func.extract('year', BillHeader.billing_date) == year
        )

        if tariff_category:
            query = query.join(ConsumerMaster, BillHeader.consumer_no == ConsumerMaster.consumer_no).filter(ConsumerMaster.tariff_category == tariff_category)

        monthly_stats = query.group_by('month_year').order_by('month_year').all()

        results = []
        overall_bills = 0
        overall_units = 0.0
        overall_revenue = 0.0

        for row in monthly_stats:
            m_year = str(row.month_year)
            bills_cnt = row.total_bills or 0
            u_sum = float(row.total_units or 0.0)
            r_sum = float(row.total_revenue or 0.0)

            overall_bills += bills_cnt
            overall_units += u_sum
            overall_revenue += r_sum

            results.append({
                "month": m_year,
                "total_bills": bills_cnt,
                "total_units": u_sum,
                "total_revenue": r_sum
            })

        return {
            "summary": {
                "year": year,
                "overall_bills": overall_bills,
                "overall_units": overall_units,
                "overall_revenue": overall_revenue
            },
            "monthly_breakdown": results
        }

    def get_consumer_report(self, consumer_no: str = None, tariff_category: str = None) -> List[Dict[str, Any]]:
        """Detailed consumer billing statement history."""
        query = db.session.query(
            ConsumerMaster.consumer_no,
            ConsumerMaster.consumer_name,
            ConsumerMaster.meter_no,
            ConsumerMaster.tariff_category,
            func.count(BillHeader.bill_number).label('bills_count'),
            func.sum(BillHeader.units).label('total_units_consumed'),
            func.sum(BillHeader.total_bill).label('total_amount_billed')
        ).outerjoin(BillHeader, ConsumerMaster.consumer_no == BillHeader.consumer_no)

        if consumer_no:
            query = query.filter(ConsumerMaster.consumer_no == consumer_no)

        if tariff_category:
            query = query.filter(ConsumerMaster.tariff_category == tariff_category)

        records = query.group_by(
            ConsumerMaster.consumer_no,
            ConsumerMaster.consumer_name,
            ConsumerMaster.meter_no,
            ConsumerMaster.tariff_category
        ).all()

        results = []
        for r in records:
            results.append({
                "consumer_no": r.consumer_no,
                "consumer_name": r.consumer_name,
                "meter_no": r.meter_no,
                "tariff_category": r.tariff_category,
                "bills_count": r.bills_count or 0,
                "total_units_consumed": float(r.total_units_consumed or 0.0),
                "total_amount_billed": float(r.total_amount_billed or 0.0)
            })

        return results
