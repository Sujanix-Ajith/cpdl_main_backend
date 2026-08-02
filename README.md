# Enterprise Electricity Billing Application Backend (Flask MVP)

A complete, production-grade RESTful API backend for an Electricity Billing Application built with Python 3.12, Flask, PostgreSQL / SQLite, SQLAlchemy, Flask-JWT-Extended, Marshmallow, and ReportLab.

---

## 🏛️ System Architecture

The application strictly adheres to a **Modular, Layered Architecture**:

```
[ HTTP Requests / Web UI / Mobile App ]
             │
             ▼
      [ Routes / Controllers ]   <-- HTTP Handling & Input Validation (No Direct DB Logic)
             │
             ▼
      [ Service Layer ]          <-- Business Orchestration & Workflow Logic
             │
             ▼
   [ Domain / Billing Engine ]   <-- Pure Financial Logic (Decimal Precision)
             │
             ▼
    [ Repository Layer ]         <-- Database Query Abstraction
             │
             ▼
    [ PostgreSQL / SQLite DB ]    <-- SQLAlchemy ORM & Auto-Migration System
```

### Directory Structure

```
├── app/
│   ├── config/             # Environment & Flask Configurations
│   ├── middleware/         # Auth RBAC Decorators & Centralized Error Handlers
│   ├── models/             # SQLAlchemy ORM Models (User, ConsumerMaster, MeterReading, BillHeader, BillDetail, ElectricityBill)
│   ├── repositories/       # Repository Pattern Abstractions
│   ├── routes/             # REST API Blueprints (Auth, Consumer, MeterReading, Billing, Reports)
│   ├── schemas/            # Marshmallow Serialization & Validation Schemas
│   ├── services/           # Business Services & Financial Billing Engine
│   └── utils/              # ReportLab PDF Generator, Exceptions, DB Seeder & Auto-Migrations
├── migrations/             # Database Migration Scripts
├── src/
│   └── openapi.json        # Complete OpenAPI / Swagger 3.0 Specification
├── tests/                  # Automated PyTest / UnitTest Suite
├── uploads/                # Consumer Upload File Storage
├── generated_bills/        # PDF Invoice Output Directory
├── Dockerfile              # Multi-Stage Production Docker Build
├── docker-compose.yml      # Orchestration with PostgreSQL 16
├── run.py                  # Server Entry Point
├── server.ts               # Express / Vite Proxy Server (Full-Stack integration)
└── requirements.txt        # Pinned Python Dependencies
```

---

## ⚡ Recent Technical Updates & Schema Enhancements

1. **New `electricity_bill` Comprehensive Table & Model (`app/models/electricity_bill.py`)**:
   - Implemented full SQL schema matching production utility standards (`BIGSERIAL id`, utility headers, consumer/account identifiers, connection/tariff attributes, meter readings, charge items, total balances, and reference numbers).
   - Automatically populates an `electricity_bill` record whenever a consumer bill is generated.
   - Provides REST API endpoints (`GET /api/billing/electricity-bill`, `POST /api/billing/electricity-bill`, `GET /api/billing/electricity-bill/<id>`).
2. **Interactive Swagger UI Documentation (`/apidocs`, `/swagger`, `/docs`, `/api/docs`)**:
   - Interactive Swagger UI documentation is served directly at `/docs`, `/swagger`, `/apidocs`, and `/api/docs`.
   - Raw OpenAPI 3.0 specification is available at `/api/swagger.json`.
3. **Dual Password Storage Model (`plain_password` & `password_hash`)**:
   - `User` model (`app/models/user.py`) stores both `plain_password` (string format) and `password_hash` (BCrypt hash format).
4. **Automatic Schema Migration Handler (`app/utils/migration.py`)**:
   - Dynamically inspects existing database tables on app context creation.
   - Auto-applies `ALTER TABLE` statements for newly added columns across PostgreSQL, MySQL, and SQLite dialects seamlessly.
3. **Enhanced Tariff Categories & Consumer Status**:
   - Supports 12+ industry-standard tariff categories (`LTDS-I`, `LTDS-II`, `LTDS-III`, `NDS-I` through `NDS-V`, `HT`, `EHT`, `EV`, `AGRICULTURE`, `PUBLIC_UTILITY`, `STREET_LIGHT`).
   - Filters consumers by status (`ACTIVE`, `INACTIVE`) and tariff categories.

---

## 🔑 Default Seed Accounts

Upon first launch, the application automatically initializes and seeds the database with default accounts. Password credentials are accessible in both `plain_password` and BCrypt `password_hash`:

| Username | Plain Password | Role | Email |
| :--- | :--- | :--- | :--- |
| `admin` | `admin123` | `ADMIN` | `admin@powerutility.com` |
| `supervisor` | `supervisor123` | `SUPERVISOR` | `supervisor@powerutility.com` |
| `reader1` | `reader123` | `METER_READER` | `reader1@powerutility.com` |

---

## 🛠️ Core Modules & Features

### 1. Authentication & RBAC
- **JWT Tokens**: Access token & refresh token lifecycle managed by `Flask-JWT-Extended`.
- **Role-Based Access**: Role guards for `ADMIN`, `SUPERVISOR`, and `METER_READER`.
- **User Passwords**: Automatically stores string representation in `plain_password` alongside `password_hash`.

### 2. Consumer Master Management
- Bulk upload via **CSV or Excel** (`.xlsx` / `.xls`).
- Detailed fields: `consumer_no`, `consumer_name`, `address`, `meter_no`, `previous_reading`, `tariff_category`, `energy_rate`, `fixed_charge`, `electricity_duty_percent`, `fppca_rate`, `mc_tax`, `arrears`, `interest`, `adjustment`, `prompt_payment_rebate`, `delayed_payment_surcharge`, `status`.
- Paginated search and multi-field filtering.

### 3. Meter Reading System
- Endpoint for capturing field readings (`POST /api/meter-reading`).
- Supports OCR readings, manual readings, GPS coordinates, image attachments, and previous/current reading comparison.

### 4. Financial Billing Engine
- High-precision calculation utilizing Python `Decimal` (`ROUND_HALF_UP`).
- Breakdown calculation:
  - $\text{Units} = \text{Current Reading} - \text{Previous Reading}$
  - $\text{Energy Charge} = \text{Units} \times \text{Energy Rate}$
  - $\text{Fixed Charge} = \text{Monthly Fixed Charge Rate}$
  - $\text{FPPCA} = \text{Units} \times \text{FPPCA Rate}$
  - $\text{Electricity Duty} = (\text{Energy Charge} + \text{Fixed Charge} + \text{FPPCA}) \times \text{Duty \%}$
  - $\text{MC Tax} = \text{Municipal Tax}$
  - $\text{Total Bill} = \text{Energy Charge} + \text{Fixed Charge} + \text{FPPCA} + \text{Duty} + \text{MC Tax} + \text{Arrears} + \text{Interest} + \text{Adjustment} - \text{Rebate} + \text{Surcharge}$

### 5. ReportLab PDF Invoice Generator
- Automatic compilation of downloadable PDF bills stored in `generated_bills/`.
- Accessible via `/api/billing/pdf/<bill_number>`.

---

## 🚀 Running Environment & Execution Guide

### Environment Prerequisites
- **Python**: Version `3.10` or higher (`3.12` recommended)
- **Node.js**: Version `18+` (for full-stack Vite runner)
- **Database**: PostgreSQL 14+ or SQLite (default fallback for rapid development)

### Local Development Setup

1. **Virtual Environment & Dependencies**:
   ```bash
   python3 -m venv venv
   source venv/bin/activate
   pip install -r requirements.txt
   ```

2. **Environment File Configuration (`.env`)**:
   Create a `.env` file in the root directory:
   ```env
   FLASK_ENV=development
   DATABASE_URL=sqlite:///electricity_billing.db
   # For PostgreSQL: postgresql://billing_user:billing_password@localhost:5432/electricity_billing_db
   SECRET_KEY=super-secret-key-change-in-production
   JWT_SECRET_KEY=jwt-secret-key-change-in-production
   ```

3. **Database Initialization & Server Launch**:
   Run the Flask server directly:
   ```bash
   python run.py
   ```
   *Note: Database tables and default seed data are created and auto-migrated automatically on startup.*

4. **Running Full-Stack Dev Mode (Express + Vite Proxy)**:
   ```bash
   npm run dev
   ```

5. **Docker Compose Execution**:
   ```bash
   docker-compose up --build -d
   ```

---

## 📖 API Endpoint Reference

### 🔐 Auth Endpoints (`/api/auth`)
| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Log in user with `username` and `password` | No |
| `POST` | `/api/auth/logout` | Revoke current JWT token | Yes |
| `POST` | `/api/auth/refresh` | Obtain new access token | Refresh Token |
| `GET` | `/api/auth/me` | Fetch active user profile | Yes |

### 👥 Consumer Endpoints (`/api/consumer`)
| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/consumer/upload` | Bulk upload CSV / Excel consumer data | Admin / Supervisor |
| `POST` | `/api/consumer` | Add single consumer record | Admin / Supervisor |
| `GET` | `/api/consumer/master` | Query consumers (supports pagination & filtering) | Yes |
| `GET` | `/api/consumer/<consumer_no>` | Get consumer detail | Yes |
| `PUT` | `/api/consumer/<consumer_no>` | Update consumer details | Admin / Supervisor |
| `DELETE` | `/api/consumer/<consumer_no>` | Delete consumer record | Admin |

### ⚡ Meter Reading Endpoints (`/api/meter-reading`)
| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/meter-reading` | Post new meter reading | Meter Reader / Admin |
| `GET` | `/api/meter-reading/<consumer_no>` | View reading history for consumer | Yes |

### 📄 Billing Endpoints (`/api/billing`)
| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/billing/generate` | Generate bill for a consumer | Admin / Supervisor |
| `GET` | `/api/billing/<bill_number>` | Fetch generated bill details | Yes |
| `GET` | `/api/billing/consumer/<consumer_no>` | List all bills for consumer | Yes |
| `GET` | `/api/billing/pdf/<bill_number>` | Download PDF invoice | Yes |
| `GET` | `/api/billing/electricity-bill` | List & search comprehensive electricity bill records | Yes |
| `POST` | `/api/billing/electricity-bill` | Create new electricity bill record | Yes |
| `GET` | `/api/billing/electricity-bill/<id>` | Fetch electricity bill by ID | Yes |

### 📚 API Documentation & Swagger UI
| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `GET` | `/docs` or `/apidocs` or `/swagger` | Interactive Swagger UI Web Documentation | No |
| `GET` | `/api/swagger.json` | OpenAPI 3.0 Specification JSON | No |

### 📊 Report Endpoints (`/api/reports`)
| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/reports/daily` | Aggregate daily billing statistics | Admin / Supervisor |
| `GET` | `/api/reports/monthly` | Aggregate monthly revenue & usage | Admin / Supervisor |
| `GET` | `/api/reports/consumer` | Historical consumer billing report | Admin / Supervisor |

---

## 🧪 Automated Testing

Execute the test suite using Python's `unittest` runner:

```bash
python3 -m unittest discover -s tests
```

All test cases verify database migrations, auth authentication flows, meter reading calculations, and bill PDF generations.

---

## 🔧 Troubleshooting Common Errors

### `sqlite3.DatabaseError: database disk image is malformed`
**Cause**: The local SQLite database file (`electricity_billing.db` or `instance/electricity_billing.db`) was corrupted during download, git checkout, or an unexpected process termination.

**Solution**:
Delete the corrupted `.db` file on your local machine so Flask can auto-create a clean, freshly seeded database on startup:

- **Windows PowerShell**:
  ```powershell
  Remove-Item -Force instance/electricity_billing.db -ErrorAction SilentlyContinue
  Remove-Item -Force electricity_billing.db -ErrorAction SilentlyContinue
  ```
- **Windows Command Prompt (cmd)**:
  ```cmd
  del /f /q instance\electricity_billing.db
  del /f /q electricity_billing.db
  ```
- **Linux / macOS Bash**:
  ```bash
  rm -f instance/electricity_billing.db electricity_billing.db
  ```

Then start the application again:
```bash
py .\run.py
```
*The app will automatically create a fresh SQLite database and seed all default accounts and sample consumer data.*

