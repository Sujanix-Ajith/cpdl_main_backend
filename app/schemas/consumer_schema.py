from marshmallow import Schema, fields, validate

SUPPORTED_TARIFF_CATEGORIES = [
    "LTDS-I", "LTDS-II", "LTDS-III",
    "NDS-I", "NDS-II", "NDS-III", "NDS-IV", "NDS-V",
    "HT", "EHT", "EV", "AGRICULTURE", "PUBLIC_UTILITY", "STREET_LIGHT"
]

class ConsumerMasterSchema(Schema):
    consumer_no = fields.String(required=True, validate=validate.Length(min=1, max=50))
    consumer_name = fields.String(required=True, validate=validate.Length(min=1, max=150))
    address = fields.String(allow_none=True)
    meter_no = fields.String(required=True, validate=validate.Length(min=1, max=50))
    tariff_category = fields.String(
        required=False, 
        validate=validate.OneOf(SUPPORTED_TARIFF_CATEGORIES), 
        dump_default="LTDS-II", 
        load_default="LTDS-II"
    )
    previous_reading = fields.Decimal(required=False, as_string=True)
    energy_rate = fields.Decimal(required=False, as_string=True)
    fixed_charge = fields.Decimal(required=False, as_string=True)
    electricity_duty_percent = fields.Decimal(required=False, as_string=True)
    fppca_rate = fields.Decimal(required=False, as_string=True)
    mc_tax = fields.Decimal(required=False, as_string=True)
    arrears = fields.Decimal(required=False, as_string=True)
    interest = fields.Decimal(required=False, as_string=True)
    adjustment = fields.Decimal(required=False, as_string=True)
    prompt_payment_rebate = fields.Decimal(required=False, as_string=True)
    delayed_payment_surcharge = fields.Decimal(required=False, as_string=True)
    status = fields.String(validate=validate.OneOf(["ACTIVE", "INACTIVE"]), dump_default="ACTIVE")
    created_at = fields.DateTime(dump_only=True)
    updated_at = fields.DateTime(dump_only=True)

class ConsumerUpdateSchema(Schema):
    consumer_name = fields.String(validate=validate.Length(min=1, max=150))
    address = fields.String(allow_none=True)
    meter_no = fields.String(validate=validate.Length(min=1, max=50))
    tariff_category = fields.String(validate=validate.OneOf(SUPPORTED_TARIFF_CATEGORIES))
    previous_reading = fields.Decimal(as_string=True)
    energy_rate = fields.Decimal(as_string=True)
    fixed_charge = fields.Decimal(as_string=True)
    electricity_duty_percent = fields.Decimal(as_string=True)
    fppca_rate = fields.Decimal(as_string=True)
    mc_tax = fields.Decimal(as_string=True)
    arrears = fields.Decimal(as_string=True)
    interest = fields.Decimal(as_string=True)
    adjustment = fields.Decimal(as_string=True)
    prompt_payment_rebate = fields.Decimal(as_string=True)
    delayed_payment_surcharge = fields.Decimal(as_string=True)
    status = fields.String(validate=validate.OneOf(["ACTIVE", "INACTIVE"]))

ConsumerCreateSchema = ConsumerMasterSchema
ConsumerResponseSchema = ConsumerMasterSchema
