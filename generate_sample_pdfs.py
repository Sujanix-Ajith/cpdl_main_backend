import os
import importlib.util

spec = importlib.util.spec_from_file_location("pdf_generator", os.path.abspath("app/utils/pdf_generator.py"))
pdf_module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pdf_module)
PDFBillGenerator = pdf_module.PDFBillGenerator

output_dir = os.path.abspath("generated_bills")
os.makedirs(output_dir, exist_ok=True)

# Sample 1: LTDS-I (Domestic - MALA)
bill1_data = {
    "bill_number": "CPDL-2026-JUN-80101",
    "consumer_no": "3000027949",
    "consumer_name": "MALA",
    "tariff_category": "LTDS-I",
    "address": "#0322 T08, HB Dhanas, Chandigarh 160014",
    "meter_no": "CH1EP20003",
    "previous_reading": 2238,
    "current_reading": 2305,
    "units": 67,
    "details": [
        {"charge_name": "Fixed Charges (ZFC) - 30 Days @ ₹30/mo", "amount": 30.00},
        {"charge_name": "Energy Charges (ZEC) - 67 Units @ ₹2.90", "amount": 194.30},
        {"charge_name": "Municipal Tax (ZMCT) - 67 Units @ ₹0.16", "amount": 10.72},
        {"charge_name": "Electricity Duty (ZGD) - 67 Units @ ₹0.09", "amount": 6.03},
        {"charge_name": "Other Charges / Minor Adjustment", "amount": -0.52},
        {"charge_name": "FPPCA Adjustment (-4.93% on EC+FC)", "amount": -11.06},
        {"charge_name": "ACD Security Deposit Interest Credit", "amount": -26.59},
        {"charge_name": "Arrears / Previous Credit Balance", "amount": -26.59},
    ],
    "total_bill": 202.00
}

# Sample 2: LTDS-II (Domestic Higher Consumption - RAHUL SHARMA)
bill2_data = {
    "bill_number": "CPDL-2026-JUN-80102",
    "consumer_no": "3000027001",
    "consumer_name": "Rahul Sharma",
    "tariff_category": "LTDS-II",
    "address": "House 102, Sector 15, Faridabad, Haryana",
    "meter_no": "MTR-889901",
    "previous_reading": 12500,
    "current_reading": 14184,
    "units": 1684,
    "details": [
        {"charge_name": "Fixed Charges (ZFC) - Sanctioned Load 13.0 kW (31 Days)", "amount": 340.00},
        {"charge_name": "Telescopic Energy Charges (ZEC) - 1684 kWh Slabs", "amount": 8566.60},
        {"charge_name": "Municipal Tax (ZMCT) - 1684 Units @ ₹0.16", "amount": 269.44},
        {"charge_name": "Electricity Duty (ZGD) - 1684 Units @ ₹0.09", "amount": 151.56},
        {"charge_name": "FPPCA Fuel Surcharge Adjustment (+2.50%)", "amount": 222.67},
        {"charge_name": "Prompt Payment Rebate Credit", "amount": -20.00},
        {"charge_name": "Arrears / Previous Balance Dues", "amount": 150.00},
    ],
    "total_bill": 9680.00
}

# Sample 3: NDS-I (Non-Domestic Commercial - AMIT VERMA)
bill3_data = {
    "bill_number": "CPDL-2026-JUN-80103",
    "consumer_no": "3000027003",
    "consumer_name": "Amit Verma",
    "tariff_category": "NDS-I",
    "address": "Plot 88, Industrial Area, Noida, UP",
    "meter_no": "MTR-889903",
    "previous_reading": 45000,
    "current_reading": 50582,
    "units": 5582,
    "details": [
        {"charge_name": "Fixed Charges (ZFC) - 18 kVA Demand (56 Days)", "amount": 1086.94},
        {"charge_name": "Commercial Energy Charges (ZEC) - 5582 kVAh @ ₹5.68", "amount": 31704.50},
        {"charge_name": "Municipal Tax (ZMCT) - 5582 kVAh @ ₹0.16", "amount": 893.12},
        {"charge_name": "Electricity Duty (ZGD) - 5582 kVAh @ ₹0.11", "amount": 614.02},
        {"charge_name": "FPPCA Adjustment (+3.20%)", "amount": 1049.33},
        {"charge_name": "Power Factor Incentive Credit (0.98 PF)", "amount": -50.00},
        {"charge_name": "Arrears / Previous Unpaid Dues", "amount": 1500.00},
    ],
    "total_bill": 36797.00
}

path1 = PDFBillGenerator.generate_bill_pdf(bill1_data, output_dir)
path2 = PDFBillGenerator.generate_bill_pdf(bill2_data, output_dir)
path3 = PDFBillGenerator.generate_bill_pdf(bill3_data, output_dir)

print("SUCCESS")
print("PDF 1:", path1)
print("PDF 2:", path2)
print("PDF 3:", path3)
