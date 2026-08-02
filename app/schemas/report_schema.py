from marshmallow import Schema, fields

class DailyReportFilterSchema(Schema):
    start_date = fields.Date(required=False)
    end_date = fields.Date(required=False)

class MonthlyReportFilterSchema(Schema):
    year = fields.Integer(required=False)

class ConsumerReportFilterSchema(Schema):
    consumer_no = fields.String(required=False)
