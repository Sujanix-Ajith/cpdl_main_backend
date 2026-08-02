from marshmallow import Schema, fields, validate

class MeterReadingCreateSchema(Schema):
    consumer_no = fields.String(required=True, validate=validate.Length(min=1, max=50))
    current_reading = fields.Decimal(required=True, as_string=True)
    ocr_reading = fields.Decimal(allow_none=True, as_string=True)
    manual_reading = fields.Decimal(allow_none=True, as_string=True)
    is_manual = fields.Boolean(load_default=False)
    image_path = fields.String(allow_none=True)
    latitude = fields.Float(allow_none=True)
    longitude = fields.Float(allow_none=True)

class MeterReadingResponseSchema(Schema):
    id = fields.Integer(dump_only=True)
    consumer_no = fields.String(dump_only=True)
    previous_reading = fields.Float(dump_only=True)
    current_reading = fields.Float(dump_only=True)
    units = fields.Float(dump_only=True)
    image_path = fields.String(dump_only=True)
    ocr_reading = fields.Float(dump_only=True)
    manual_reading = fields.Float(dump_only=True)
    latitude = fields.Float(dump_only=True)
    longitude = fields.Float(dump_only=True)
    reading_time = fields.DateTime(dump_only=True)
    meter_reader = fields.String(dump_only=True)
    created_at = fields.DateTime(dump_only=True)
