from decimal import Decimal, ROUND_HALF_UP
from typing import Dict, Any, List, Tuple
from app.models.consumer import ConsumerMaster
from app.utils.errors import ValidationError

class BillingEngine:
    """
    Enterprise Billing Engine for Electricity Utility Calculations.
    Uses Python Decimal for financial accuracy.
    """

    TWO_PLACES = Decimal('0.01')
    FOUR_PLACES = Decimal('0.0001')

    @classmethod
    def _to_decimal(cls, val, default: str = '0.00') -> Decimal:
        if val is None:
            return Decimal(default)
        if isinstance(val, Decimal):
            return val
        return Decimal(str(val))

    @classmethod
    def _round2(cls, val: Decimal) -> Decimal:
        return val.quantize(cls.TWO_PLACES, rounding=ROUND_HALF_UP)

    def calculate_units(self, previous_reading: Decimal, current_reading: Decimal) -> Decimal:
        """Calculate total consumed units."""
        if current_reading < previous_reading:
            raise ValidationError(
                f"Invalid Reading: Current reading ({current_reading}) cannot be less than previous reading ({previous_reading})"
            )
        return current_reading - previous_reading

    def calculate_energy_charge(self, units: Decimal, energy_rate: Decimal) -> Decimal:
        """Energy Charge = Units * Energy Rate per Unit."""
        raw_charge = units * energy_rate
        return self._round2(raw_charge)

    def calculate_fixed_charge(self, fixed_charge: Decimal) -> Decimal:
        """Fixed monthly service charge."""
        return self._round2(fixed_charge)

    def calculate_fppca(self, units: Decimal, fppca_rate: Decimal) -> Decimal:
        """Fuel and Power Purchase Cost Adjustment (FPPCA) = Units * FPPCA Rate."""
        raw_fppca = units * fppca_rate
        return self._round2(raw_fppca)

    def calculate_tax(self, subtotal: Decimal, duty_percent: Decimal, mc_tax: Decimal) -> Tuple[Decimal, Decimal]:
        """
        Calculates Electricity Duty and Municipal Corporation (MC) Tax.
        Returns tuple: (electricity_duty_amount, mc_tax_amount)
        """
        duty_amount = self._round2((subtotal * duty_percent) / Decimal('100.00'))
        mc_tax_amount = self._round2(mc_tax)
        return duty_amount, mc_tax_amount

    def calculate_interest(self, interest: Decimal) -> Decimal:
        """Outstanding interest on unpaid balance."""
        return self._round2(interest)

    def calculate_penalty(self, delayed_payment_surcharge: Decimal) -> Decimal:
        """Delayed payment surcharge penalty."""
        return self._round2(delayed_payment_surcharge)

    def calculate_total(
        self,
        energy_charge: Decimal,
        fixed_charge: Decimal,
        fppca: Decimal,
        electricity_duty: Decimal,
        mc_tax: Decimal,
        arrears: Decimal,
        interest: Decimal,
        adjustment: Decimal,
        rebate: Decimal,
        penalty: Decimal = Decimal('0.00')
    ) -> Decimal:
        """
        Calculates Net Grand Total Bill:
        Total = Energy Charge + Fixed Charge + FPPCA + Duty + MC Tax + Arrears + Interest + Adjustment + Penalty - Rebate
        """
        gross_total = (
            energy_charge +
            fixed_charge +
            fppca +
            electricity_duty +
            mc_tax +
            arrears +
            interest +
            adjustment +
            penalty
        )
        net_total = gross_total - rebate
        # Ensure bill total is never negative
        return max(Decimal('0.00'), self._round2(net_total))

    def generate_bill(self, consumer: ConsumerMaster, current_reading: Decimal) -> Dict[str, Any]:
        """
        Master calculation orchestration.
        Given a Consumer object and current meter reading, performs all billing calculations.
        Returns a structured dictionary with header info and itemized charges list.
        """
        prev_reading = self._to_decimal(consumer.previous_reading)
        curr_reading = self._to_decimal(current_reading)
        
        # 1. Calculate Units
        units = self.calculate_units(prev_reading, curr_reading)

        # 2. Tariff Rates from Consumer Master
        energy_rate = self._to_decimal(consumer.energy_rate, '5.50')
        fixed_charge_rate = self._to_decimal(consumer.fixed_charge, '100.00')
        duty_percent = self._to_decimal(consumer.electricity_duty_percent, '5.00')
        fppca_rate = self._to_decimal(consumer.fppca_rate, '0.25')
        mc_tax_val = self._to_decimal(consumer.mc_tax, '10.00')
        arrears_val = self._to_decimal(consumer.arrears, '0.00')
        interest_val = self._to_decimal(consumer.interest, '0.00')
        adjustment_val = self._to_decimal(consumer.adjustment, '0.00')
        rebate_val = self._to_decimal(consumer.prompt_payment_rebate, '0.00')
        surcharge_val = self._to_decimal(consumer.delayed_payment_surcharge, '0.00')

        # 3. Individual Charges
        energy_charge = self.calculate_energy_charge(units, energy_rate)
        fixed_charge = self.calculate_fixed_charge(fixed_charge_rate)
        fppca = self.calculate_fppca(units, fppca_rate)
        
        subtotal_for_duty = energy_charge + fixed_charge + fppca
        electricity_duty, mc_tax = self.calculate_tax(subtotal_for_duty, duty_percent, mc_tax_val)
        
        interest = self.calculate_interest(interest_val)
        penalty = self.calculate_penalty(surcharge_val)
        arrears = self._round2(arrears_val)
        adjustment = self._round2(adjustment_val)
        rebate = self._round2(rebate_val)

        # 4. Grand Total
        grand_total = self.calculate_total(
            energy_charge=energy_charge,
            fixed_charge=fixed_charge,
            fppca=fppca,
            electricity_duty=electricity_duty,
            mc_tax=mc_tax,
            arrears=arrears,
            interest=interest,
            adjustment=adjustment,
            rebate=rebate,
            penalty=Decimal('0.00') # Prompt bill is generated before due date
        )

        # Itemized Details
        charge_items = [
            {"charge_name": "Energy Charge", "amount": energy_charge},
            {"charge_name": "Fixed Charge", "amount": fixed_charge},
            {"charge_name": "FPPCA", "amount": fppca},
            {"charge_name": "Electricity Duty", "amount": electricity_duty},
            {"charge_name": "MC Tax", "amount": mc_tax},
            {"charge_name": "Arrears", "amount": arrears},
            {"charge_name": "Interest", "amount": interest},
            {"charge_name": "Adjustment", "amount": adjustment},
            {"charge_name": "Prompt Payment Rebate", "amount": -rebate},
            {"charge_name": "Delayed Payment Surcharge", "amount": penalty}
        ]

        return {
            "consumer_no": consumer.consumer_no,
            "consumer_name": consumer.consumer_name,
            "meter_no": consumer.meter_no,
            "address": consumer.address,
            "tariff_category": getattr(consumer, "tariff_category", "LTDS-II") if hasattr(consumer, "tariff_category") else (consumer.get("tariff_category", "LTDS-II") if isinstance(consumer, dict) else "LTDS-II"),
            "previous_reading": prev_reading,
            "current_reading": curr_reading,
            "units": units,
            "energy_rate": energy_rate,
            "energy_charge": energy_charge,
            "fixed_charge": fixed_charge,
            "fppca": fppca,
            "electricity_duty": electricity_duty,
            "mc_tax": mc_tax,
            "arrears": arrears,
            "interest": interest,
            "adjustment": adjustment,
            "rebate": rebate,
            "penalty": penalty,
            "total_bill": grand_total,
            "charge_items": charge_items
        }
