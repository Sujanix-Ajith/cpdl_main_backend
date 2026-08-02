import unittest
from decimal import Decimal
from app import create_app
from app.extensions import db
from app.models.consumer import ConsumerMaster
from app.models.user import User, UserRole
from app.services.billing_engine import BillingEngine

class TestBillingEngine(unittest.TestCase):
    def setUp(self):
        self.engine = BillingEngine()
        self.app = create_app('testing')
        self.app_context = self.app.app_context()
        self.app_context.push()
        db.create_all()

    def tearDown(self):
        db.session.remove()
        db.drop_all()
        self.app_context.pop()

    def test_units_calculation(self):
        units = self.engine.calculate_units(Decimal('100.00'), Decimal('250.00'))
        self.assertEqual(units, Decimal('150.00'))

    def test_energy_charge_calculation(self):
        charge = self.engine.calculate_energy_charge(Decimal('100.00'), Decimal('5.50'))
        self.assertEqual(charge, Decimal('550.00'))

    def test_full_bill_generation(self):
        consumer = ConsumerMaster(
            consumer_no="3000027001",
            consumer_name="Test User",
            meter_no="MTR-001",
            previous_reading=Decimal('1000.00'),
            energy_rate=Decimal('5.50'),
            fixed_charge=Decimal('100.00'),
            electricity_duty_percent=Decimal('5.00'),
            fppca_rate=Decimal('0.25'),
            mc_tax=Decimal('10.00'),
            arrears=Decimal('0.00'),
            interest=Decimal('0.00'),
            adjustment=Decimal('0.00'),
            prompt_payment_rebate=Decimal('20.00'),
            delayed_payment_surcharge=Decimal('50.00')
        )
        calc = self.engine.generate_bill(consumer, Decimal('1200.00'))
        
        # 200 units * 5.50 = 1100.00 Energy Charge
        self.assertEqual(calc["units"], Decimal('200.00'))
        self.assertEqual(calc["energy_charge"], Decimal('1100.00'))
        self.assertEqual(calc["fixed_charge"], Decimal('100.00'))
        self.assertEqual(calc["fppca"], Decimal('50.00')) # 200 * 0.25 = 50.00
        # Subtotal for duty = 1100 + 100 + 50 = 1250. 5% duty = 62.50
        self.assertEqual(calc["electricity_duty"], Decimal('62.50'))
        # Total = 1100 + 100 + 50 + 62.50 + 10 - 20 (rebate) = 1302.50
        self.assertEqual(calc["total_bill"], Decimal('1302.50'))

    def test_api_generate_bill(self):
        client = self.app.test_client()
        # Create user & login to get JWT
        with self.app.app_context():
            user = User(username="admin_test", email="admin_test@example.com", role=UserRole.ADMIN)
            user.set_password("Admin@123")
            db.session.add(user)
            db.session.commit()

        login_res = client.post('/api/auth/login', json={
            "username": "admin_test",
            "password": "Admin@123"
        })
        token = login_res.get_json()["access_token"]

        headers = {"Authorization": f"Bearer {token}"}
        res = client.post('/api/billing/generate', json={
            "consumer_no": "3000027001",
            "current_reading": 12800.00
        }, headers=headers)

        self.assertEqual(res.status_code, 201)
        data = res.get_json()
        self.assertTrue(data["success"])
        self.assertIn("bill_number", data)

    def test_electricity_bill_and_swagger_api(self):
        client = self.app.test_client()

        # Test Swagger & API Docs
        res_swagger = client.get('/api/swagger.json')
        self.assertEqual(res_swagger.status_code, 200)
        self.assertIn("info", res_swagger.get_json())

        res_docs = client.get('/docs')
        self.assertEqual(res_docs.status_code, 200)
        self.assertIn("SwaggerUIBundle", res_docs.get_data(as_text=True))

        res_apidocs = client.get('/apidocs')
        self.assertEqual(res_apidocs.status_code, 200)

        # Login admin user
        with self.app.app_context():
            user = User(username="admin_eb", email="admin_eb@example.com", role=UserRole.ADMIN)
            user.set_password("Admin@123")
            db.session.add(user)
            db.session.commit()

        login_res = client.post('/api/auth/login', json={
            "username": "admin_eb",
            "password": "Admin@123"
        })
        token = login_res.get_json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # Test Create Electricity Bill
        res_create = client.post('/api/billing/electricity-bill', json={
            "utility_name": "Central Power Distribution Limited",
            "consumer_name": "Rahul Sharma",
            "consumer_no": "3000027001",
            "bill_no": "CPDL000999",
            "tariff_category": "LTDS-II",
            "net_payable": 1250.00
        }, headers=headers)
        self.assertEqual(res_create.status_code, 201)
        created_data = res_create.get_json()
        eb_id = created_data["electricity_bill"]["id"]

        # Test Get Electricity Bill by ID
        res_get = client.get(f'/api/billing/electricity-bill/{eb_id}', headers=headers)
        self.assertEqual(res_get.status_code, 200)
        self.assertEqual(res_get.get_json()["electricity_bill"]["consumer_name"], "Rahul Sharma")

        # Test List Electricity Bills
        res_list = client.get('/api/billing/electricity-bill?consumer_no=3000027001', headers=headers)
        self.assertEqual(res_list.status_code, 200)
        self.assertGreaterEqual(res_list.get_json()["total"], 1)

if __name__ == '__main__':
    unittest.main()
