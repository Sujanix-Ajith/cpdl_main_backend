# 📊 Database vs. CPDL Formula Sheets Column Comparison

This document details the comparison between the **CPDL FY 2026-27 Tariff Formula Sheets** (including `Book3.xlsx`, `cpdl_billing.db`, and the printed bill layout) and the **Database Models** (`consumer_master`, `electricity_bill`, `bill_header`, `bill_details`, and `meter_readings`).

---

## 📌 Executive Summary

The CPDL Tariff Billing Engine relies on precise, multi-slab, date-proportional calculation parameters (e.g., 85% Contracted Load floor, billing days scale factor, slab limits scaling, and per-line-item rates). While the basic billing tables hold aggregate bill sums, several detailed fields present in the official Excel Formula Sheets and line-item breakdown engine are currently **missing or unmodeled** as explicit columns in the core database schema.

---

## 1. `consumer_master` Table Comparison

### Current Database Columns
| Column Name | Data Type | Status in Formula Sheets |
| :--- | :--- | :--- |
| `consumer_no` | `VARCHAR(50)` | ✅ Present |
| `consumer_name` | `VARCHAR(150)` | ✅ Present |
| `address` | `TEXT` | ✅ Present |
| `meter_no` | `VARCHAR(50)` | ✅ Present |
| `previous_reading` | `NUMERIC(12,2)` | ✅ Present |
| `energy_rate` | `NUMERIC(10,4)` | ✅ Present |
| `fixed_charge` | `NUMERIC(10,2)` | ✅ Present |
| `electricity_duty_percent` | `NUMERIC(5,2)` | ✅ Present |
| `fppca_rate` | `NUMERIC(10,4)` | ✅ Present |
| `mc_tax` | `NUMERIC(10,2)` | ✅ Present |
| `arrears` | `NUMERIC(12,2)` | ✅ Present |
| `interest` | `NUMERIC(12,2)` | ✅ Present |
| `adjustment` | `NUMERIC(12,2)` | ✅ Present |
| `prompt_payment_rebate` | `NUMERIC(12,2)` | ✅ Present |
| `delayed_payment_surcharge` | `NUMERIC(12,2)` | ✅ Present |
| `tariff_category` | `VARCHAR(30)` | ✅ Present |
| `status` | `VARCHAR(20)` | ✅ Present |

### ❌ Columns Missing in `consumer_master` Database Table
| Missing Column | Data Type | Usage in Formula Sheets / Billing Engine |
| :--- | :--- | :--- |
| `contracted_load_kw` / `sanctioned_load_kw` | `NUMERIC(12,3)` | Contracted demand in kW (used to calculate 85% threshold and Fixed Charge `ZFC`). |
| `recorded_load_kw` | `NUMERIC(12,3)` | Peak recorded demand in kW for the period. |
| `load_85_percent_kw` | `NUMERIC(12,3)` | Calculated 85% floor limit of contracted load (`contracted_load_kw * 0.85`). |
| `contract_demand_kva` | `NUMERIC(12,3)` | Contract demand in kVA (used for kVA / industrial tariffs). |
| `has_solar` | `BOOLEAN` | Net metering flag indicating solar export credit eligibility. |
| `avg_power_factor` | `NUMERIC(6,3)` | Average power factor value for Power Factor incentive/surcharge (`ZPF`). |
| `bp_no` | `VARCHAR(50)` | Business Partner Identification Number. |
| `feeder_code` | `VARCHAR(100)` | Feeder identification code. |
| `sub_division` | `VARCHAR(150)` | Sub-division office code. |
| `book_group` | `VARCHAR(100)` | Binder / Billing route group number. |

---

## 2. `bill_header` / `electricity_bill` Table Comparison

### Current Database Columns
| Column Name | Data Type | Status in Formula Sheets |
| :--- | :--- | :--- |
| `bill_number` / `bill_no` | `VARCHAR(50)` | ✅ Present |
| `consumer_no` | `VARCHAR(50)` | ✅ Present |
| `consumer_name` | `VARCHAR(150)` | ✅ Present |
| `billing_date` / `bill_date` | `DATE` / `DATETIME` | ✅ Present |
| `previous_reading` / `prev_reading_kwh` | `NUMERIC` | ✅ Present |
| `current_reading` / `curr_reading_kwh` | `NUMERIC` | ✅ Present |
| `units` / `units_import_kwh` | `NUMERIC` | ✅ Present |
| `energy_charges` | `NUMERIC(14,2)` | ✅ Present |
| `fixed_charges` | `NUMERIC(14,2)` | ✅ Present |
| `electricity_duty` | `NUMERIC(14,2)` | ✅ Present |
| `municipal_tax` | `NUMERIC(14,2)` | ✅ Present |
| `fppca_adj` | `NUMERIC(14,2)` | ✅ Present |
| `total_bill` / `net_payable` | `NUMERIC(14,2)` | ✅ Present |
| `due_date_cash` | `DATE` | ✅ Present |

### ❌ Columns Missing in `bill_header` / `electricity_bill` Database Tables
| Missing Column | Data Type | Usage in Formula Sheets / Billing Engine |
| :--- | :--- | :--- |
| `from_date` / `period_from` | `DATE` | Explicit start date of the billing cycle (e.g. `2026-05-26`). |
| `to_date` / `period_to` | `DATE` | Explicit end date of the billing cycle (e.g. `2026-07-20`). |
| `billing_days` | `INTEGER` | Exact duration of billing cycle in days (`to_date - from_date + 1`). |
| `slab_days` | `INTEGER` | Standard slab period days (default `30` days). |
| `scale_factor` | `NUMERIC(8,6)` | Scale factor ratio (`billing_days / slab_days`, e.g. `56 / 30 = 1.8667`). |
| `recorded_load_kw` | `NUMERIC(12,3)` | Maximum demand recorded in kW for this billing cycle. |
| `load_85_percent_kw` | `NUMERIC(12,3)` | 85% contracted load threshold for this bill. |
| `billing_load_kw` | `NUMERIC(12,3)` | Billing load kW used for Fixed Charge calculation (`max(recorded_load, 85% contracted)`). |
| `fppa_percent` | `NUMERIC(6,3)` | FPPA percentage rate applied to `(EC + FC)` (e.g. `-5.77%` or `0%`). |
| `government_duty_rate` | `NUMERIC(8,4)` | Rate per unit for Government Duty (e.g. `0.09` or `0.11`). |
| `municipal_charge_rate` | `NUMERIC(8,4)` | Rate per unit for Municipal Charge (e.g. `0.16`). |
| `subtotal_amount` | `NUMERIC(14,2)` | Gross subtotal before FPPA adjustments. |
| `grand_total_net` | `NUMERIC(14,2)` | Final net total bill payable. |

---

## 3. `bill_details` vs. Detailed Line Items (`bill_line_items`) Comparison

In the Formula Sheets (`Book3.xlsx` & `cpdl_billing.db`), bills generate granular itemized line records. The DB table `bill_details` currently only stores basic key-value charge names and amounts.

### Current `bill_details` Columns
| Column Name | Data Type | Status |
| :--- | :--- | :--- |
| `id` | `INTEGER` | ✅ Present |
| `bill_number` | `VARCHAR(50)` | ✅ Present |
| `charge_name` | `VARCHAR(100)` | ✅ Present |
| `amount` | `NUMERIC(12,2)` | ✅ Present |

### ❌ Columns Missing in `bill_details` / `bill_line_items` Database Table
| Missing Column | Data Type | Usage in Formula Sheets / Billing Engine |
| :--- | :--- | :--- |
| `charge_code` | `VARCHAR(30)` | Official CPDL code (e.g. `ZFC`, `ZEC1`, `ZEC2`, `ZEC3`, `ZEC4`, `ZEC5`, `ZFPPA`, `ZGD`, `ZMCT`, `ZPF`, `ZSOLAR`). |
| `side` | `VARCHAR(15)` | Charge type classifier (`charge` vs `rebate`). |
| `billing_quantity` | `NUMERIC(14,4)` | Quantity/Units/kW billed for this line item (e.g., `186.67` units or `4.9198` kW). |
| `rate` | `NUMERIC(10,4)` | Rate per unit applied to this line item (e.g., `120.00`, `4.60`, `0.11`, `0.16`). |
| `is_confirmed` | `BOOLEAN` | Tariff confirmation status flag (`1` = Official confirmed rate, `0` = Provisional). |
| `note` | `TEXT` | Regulatory note or rule text (e.g., *"Changes Every Month As per Regulation"*). |

---

## 4. `meter_readings` Table Comparison

### Current Database Columns
| Column Name | Data Type | Status in Formula Sheets |
| :--- | :--- | :--- |
| `id` | `INTEGER` | ✅ Present |
| `consumer_no` | `VARCHAR(50)` | ✅ Present |
| `previous_reading` | `NUMERIC(12,2)` | ✅ Present |
| `current_reading` | `NUMERIC(12,2)` | ✅ Present |
| `units` | `NUMERIC(12,2)` | ✅ Present |
| `image_path` | `VARCHAR(255)` | ✅ Present |
| `ocr_reading` | `NUMERIC(12,2)` | ✅ Present |
| `manual_reading` | `NUMERIC(12,2)` | ✅ Present |
| `latitude` | `FLOAT` | ✅ Present |
| `longitude` | `FLOAT` | ✅ Present |
| `reading_time` | `DATETIME` | ✅ Present |
| `meter_reader` | `VARCHAR(100)` | ✅ Present |

### ❌ Columns Missing in `meter_readings` Database Table
| Missing Column | Data Type | Usage in Formula Sheets / Billing Engine |
| :--- | :--- | :--- |
| `period_from` | `DATE` | Meter reading period start date. |
| `period_to` | `DATE` | Meter reading period end date. |
| `multiplier` / `mf` | `NUMERIC(8,3)` | Meter multiplication factor (default `1.0`). |
| `recorded_load_kw` / `mdi_kw` | `NUMERIC(12,3)` | Maximum Demand Indicator (MDI) in kW captured at reading. |
| `avg_power_factor` | `NUMERIC(6,3)` | Average Power Factor recorded during the billing period. |

---

## 🛠️ Summary List of All Missing Columns Across All DB Tables

Below is the consolidated, master checklist of all **31 missing columns** across the database schemas:

```text
1. consumer_master:
   - contracted_load_kw
   - recorded_load_kw
   - load_85_percent_kw
   - contract_demand_kva
   - has_solar
   - avg_power_factor
   - bp_no
   - feeder_code
   - sub_division
   - book_group

2. bill_header / electricity_bill:
   - from_date
   - to_date
   - billing_days
   - slab_days
   - scale_factor
   - recorded_load_kw
   - load_85_percent_kw
   - billing_load_kw
   - fppa_percent
   - government_duty_rate
   - municipal_charge_rate
   - subtotal_amount
   - grand_total_net

3. bill_details / bill_line_items:
   - charge_code
   - side
   - billing_quantity
   - rate
   - is_confirmed
   - note

4. meter_readings:
   - period_from
   - period_to
   - multiplier
   - recorded_load_kw
   - avg_power_factor
```

---

## 💡 Recommended SQL Database Migration Script

To align the database schema with the official CPDL FY 2026-27 Formula Sheets, execute the following DDL statements:

```sql

-- 1. Upgrade Consumer Master Table
ALTER TABLE consumer_master ADD COLUMN contracted_load_kw NUMERIC(12,3) DEFAULT 10.0;
ALTER TABLE consumer_master ADD COLUMN recorded_load_kw NUMERIC(12,3) DEFAULT 0.0;
ALTER TABLE consumer_master ADD COLUMN load_85_percent_kw NUMERIC(12,3) DEFAULT 8.5;
ALTER TABLE consumer_master ADD COLUMN contract_demand_kva NUMERIC(12,3) DEFAULT 0.0;
ALTER TABLE consumer_master ADD COLUMN has_solar BOOLEAN DEFAULT FALSE;
ALTER TABLE consumer_master ADD COLUMN avg_power_factor NUMERIC(6,3) DEFAULT 0.95;
ALTER TABLE consumer_master ADD COLUMN bp_no VARCHAR(50);
ALTER TABLE consumer_master ADD COLUMN feeder_code VARCHAR(100);
ALTER TABLE consumer_master ADD COLUMN sub_division VARCHAR(150);
ALTER TABLE consumer_master ADD COLUMN book_group VARCHAR(100);

-- 2. Upgrade Bill Header Table
ALTER TABLE bill_header ADD COLUMN from_date DATE;
ALTER TABLE bill_header ADD COLUMN to_date DATE;
ALTER TABLE bill_header ADD COLUMN billing_days INTEGER DEFAULT 30;
ALTER TABLE bill_header ADD COLUMN slab_days INTEGER DEFAULT 30;
ALTER TABLE bill_header ADD COLUMN scale_factor NUMERIC(8,6) DEFAULT 1.0;
ALTER TABLE bill_header ADD COLUMN recorded_load_kw NUMERIC(12,3) DEFAULT 0.0;
ALTER TABLE bill_header ADD COLUMN load_85_percent_kw NUMERIC(12,3) DEFAULT 8.5;
ALTER TABLE bill_header ADD COLUMN billing_load_kw NUMERIC(12,3) DEFAULT 8.5;
ALTER TABLE bill_header ADD COLUMN fppa_percent NUMERIC(6,3) DEFAULT 0.0;
ALTER TABLE bill_header ADD COLUMN government_duty_rate NUMERIC(8,4) DEFAULT 0.09;
ALTER TABLE bill_header ADD COLUMN municipal_charge_rate NUMERIC(8,4) DEFAULT 0.16;
ALTER TABLE bill_header ADD COLUMN subtotal_amount NUMERIC(14,2) DEFAULT 0.0;
ALTER TABLE bill_header ADD COLUMN grand_total_net NUMERIC(14,2) DEFAULT 0.0;

-- 3. Upgrade Bill Details Table
ALTER TABLE bill_details ADD COLUMN charge_code VARCHAR(30);
ALTER TABLE bill_details ADD COLUMN side VARCHAR(15) DEFAULT 'charge';
ALTER TABLE bill_details ADD COLUMN billing_quantity NUMERIC(14,4) DEFAULT 0.0;
ALTER TABLE bill_details ADD COLUMN rate NUMERIC(10,4) DEFAULT 0.0;
ALTER TABLE bill_details ADD COLUMN is_confirmed BOOLEAN DEFAULT TRUE;
ALTER TABLE bill_details ADD COLUMN note TEXT;

-- 4. Upgrade Meter Readings Table
ALTER TABLE meter_readings ADD COLUMN period_from DATE;
ALTER TABLE meter_readings ADD COLUMN period_to DATE;
ALTER TABLE meter_readings ADD COLUMN multiplier NUMERIC(8,3) DEFAULT 1.0;
ALTER TABLE meter_readings ADD COLUMN recorded_load_kw NUMERIC(12,3) DEFAULT 0.0;
ALTER TABLE meter_readings ADD COLUMN avg_power_factor NUMERIC(6,3) DEFAULT 0.95;
```
