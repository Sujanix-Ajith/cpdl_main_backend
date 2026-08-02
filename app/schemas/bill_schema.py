from marshmallow import Schema, fields, validate, EXCLUDE

class BillGenerateRequestSchema(Schema):
    class Meta:
        unknown = EXCLUDE

    consumer_no = fields.String(required=True, validate=validate.Length(min=1, max=50))
    current_reading = fields.Raw(required=True)
    billing_date = fields.String(allow_none=True)
    due_date = fields.String(allow_none=True)
    bill_month = fields.String(allow_none=True)
    reading_date = fields.String(allow_none=True)
    ocr_reading = fields.Raw(allow_none=True)
    manual_reading = fields.Raw(allow_none=True)
    is_manual = fields.Boolean(load_default=False)
    image_path = fields.String(allow_none=True)
    latitude = fields.Float(allow_none=True)
    longitude = fields.Float(allow_none=True)

class BillDetailSchema(Schema):
    id = fields.Integer(dump_only=True)
    bill_number = fields.String(dump_only=True)
    charge_name = fields.String(dump_only=True)
    amount = fields.Float(dump_only=True)

class BillHeaderSchema(Schema):
    bill_number = fields.String(dump_only=True)
    consumer_no = fields.String(dump_only=True)
    consumer_name = fields.String(dump_only=True)
    billing_date = fields.DateTime(dump_only=True)
    previous_reading = fields.Float(dump_only=True)
    current_reading = fields.Float(dump_only=True)
    units = fields.Float(dump_only=True)
    total_bill = fields.Float(dump_only=True)
    pdf_path = fields.String(dump_only=True)
    pdf_url = fields.String(dump_only=True)
    created_at = fields.DateTime(dump_only=True)
    details = fields.List(fields.Nested(BillDetailSchema), dump_only=True)
