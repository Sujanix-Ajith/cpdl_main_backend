from datetime import date, timedelta
from typing import Dict, Any
from app.repositories.report_repository import ReportRepository

class ReportService:
    """Service layer for Reports and Analytics."""

    def __init__(self, report_repo: ReportRepository = None):
        self.report_repo = report_repo or ReportRepository()

    def get_daily_reports(self, start_date_str: str = None, end_date_str: str = None, tariff_category: str = None) -> Dict[str, Any]:
        today = date.today()
        if not end_date_str:
            end_date = today
        else:
            end_date = date.fromisoformat(end_date_str)

        if not start_date_str:
            start_date = end_date - timedelta(days=30)
        else:
            start_date = date.fromisoformat(start_date_str)

        report = self.report_repo.get_daily_report(start_date, end_date, tariff_category)
        return {
            "success": True,
            "data": report
        }

    def get_monthly_reports(self, year: int = None, tariff_category: str = None) -> Dict[str, Any]:
        if not year:
            year = date.today().year

        report = self.report_repo.get_monthly_report(year, tariff_category)
        return {
            "success": True,
            "data": report
        }

    def get_consumer_reports(self, consumer_no: str = None, tariff_category: str = None) -> Dict[str, Any]:
        report = self.report_repo.get_consumer_report(consumer_no, tariff_category)
        return {
            "success": True,
            "data": report
        }
