# ⚡ Electricity Billing System - Android API Integration Specification

> **Target Audience:** Android / Mobile Developers & Backend Integrators  
> **API Version:** `1.0.0`  
> **Base URL:** `https://ais-dev-hjutrmqrbsndisvolzgcxx-452906995180.asia-southeast1.run.app/api`  
> **Interactive Swagger UI:** `https://ais-dev-hjutrmqrbsndisvolzgcxx-452906995180.asia-southeast1.run.app/docs`  
> **OpenAPI Specification JSON:** `https://ais-dev-hjutrmqrbsndisvolzgcxx-452906995180.asia-southeast1.run.app/api/swagger.json`

---

## 🔑 1. Authentication & Global Headers

All secured requests must include the **Bearer Token** obtained during login in the `Authorization` HTTP header.

### Standard Request Headers
```http
Content-Type: application/json
Accept: application/json
Authorization: Bearer <access_token>
```

---

## 🔐 2. Authentication APIs (`/api/auth`)

### 2.1 User Login
Authenticates users (Admin, Supervisor, Meter Reader) and returns JWT access and refresh tokens.

* **Endpoint:** `POST /api/auth/login`
* **Auth Required:** No

#### Request Body
```json
{
  "username": "admin",
  "password": "admin123"
}
```

#### Response Body (`200 OK`)
```json
{
  "success": true,
  "message": "Login successful",
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "Bearer",
  "user": {
    "id": 1,
    "username": "admin",
    "email": "admin@electricity.gov.in",
    "role": "ADMIN",
    "is_active": true,
    "created_at": "2026-07-26T23:00:00.000Z",
    "updated_at": "2026-07-26T23:00:00.000Z"
  }
}
```

#### Default Credentials for Testing
| Username | Password | Role |
| :--- | :--- | :--- |
| `admin` | `admin123` | `ADMIN` |
| `supervisor` | `supervisor123` | `SUPERVISOR` |
| `reader1` | `reader123` | `METER_READER` |

---

### 2.2 Get Active User Profile
Fetches current authenticated user details.

* **Endpoint:** `GET /api/auth/me`
* **Auth Required:** Yes (`Bearer <access_token>`)

#### Response Body (`200 OK`)
```json
{
  "success": true,
  "user": {
    "id": 1,
    "username": "admin",
    "email": "admin@electricity.gov.in",
    "role": "ADMIN",
    "is_active": true
  }
}
```

---

### 2.3 Token Refresh
Generates a new access token using a valid refresh token.

* **Endpoint:** `POST /api/auth/refresh`
* **Auth Required:** No

#### Request Body
```json
{
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

#### Response Body (`200 OK`)
```json
{
  "success": true,
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

---

### 2.4 User Logout
Invalidates session.

* **Endpoint:** `POST /api/auth/logout`
* **Auth Required:** Yes

#### Response Body (`200 OK`)
```json
{
  "success": true,
  "message": "Successfully logged out"
}
```

---

## 👥 3. Consumer Management APIs (`/api/consumer`)

### 3.1 List / Search Consumers
Retrieves paginated consumer master directory.

* **Endpoint:** `GET /api/consumer/master`
* **Auth Required:** Yes
* **Query Parameters:**
  * `q` (string, optional): Search keyword (Consumer No, Name, or Meter No)
  * `tariff` (string, optional): Filter by tariff (e.g. `LTDS-I`, `LTDS-II`, `NDS-II`)
  * `status` (string, optional): Filter status (`ACTIVE`, `INACTIVE`)
  * `page` (integer, default: `1`)
  * `per_page` (integer, default: `20`)

#### Response Body (`200 OK`)
```json
{
  "success": true,
  "items": [
    {
      "id": 1,
      "consumer_no": "3000027001",
      "consumer_name": "Rahul Sharma",
      "address": "House 102, Sector 15, Faridabad, Haryana",
      "meter_no": "MTR-889901",
      "tariff_category": "LTDS-II",
      "previous_reading": 12500.0,
      "energy_rate": 5.5,
      "fixed_charge": 100.0,
      "electricity_duty_percent": 5.0,
      "fppca_rate": 0.25,
      "mc_tax": 10.0,
      "arrears": 0.0,
      "status": "ACTIVE"
    }
  ],
  "total": 1,
  "page": 1,
  "pages": 1,
  "per_page": 20
}
```

---

### 3.2 Get Single Consumer Detail
* **Endpoint:** `GET /api/consumer/{consumer_no}`
* **Auth Required:** Yes

#### Response Body (`200 OK`)
```json
{
  "success": true,
  "consumer": {
    "consumer_no": "3000027001",
    "consumer_name": "Rahul Sharma",
    "address": "House 102, Sector 15, Faridabad, Haryana",
    "meter_no": "MTR-889901",
    "tariff_category": "LTDS-II",
    "previous_reading": 12500.0,
    "energy_rate": 5.5,
    "fixed_charge": 100.0,
    "electricity_duty_percent": 5.0,
    "status": "ACTIVE"
  }
}
```

---

### 3.3 Create New Consumer
* **Endpoint:** `POST /api/consumer`
* **Auth Required:** Yes

#### Request Body
```json
{
  "consumer_no": "3000027005",
  "consumer_name": "Vikram Singh",
  "address": "Flat 4B, Sky Towers, Gurugram",
  "meter_no": "MTR-990011",
  "tariff_category": "LTDS-I",
  "previous_reading": 100.0,
  "energy_rate": 4.5,
  "fixed_charge": 80.0,
  "electricity_duty_percent": 5.0,
  "status": "ACTIVE"
}
```

#### Response Body (`201 Created`)
```json
{
  "success": true,
  "message": "Consumer registered successfully",
  "consumer": {
    "consumer_no": "3000027005",
    "consumer_name": "Vikram Singh",
    "meter_no": "MTR-990011",
    "status": "ACTIVE"
  }
}
```

---

## 📟 4. Meter Reading APIs (`/api/meter-reading`)

### 4.1 Submit Spot Meter Reading
Allows field meter readers to post spot readings directly from Android devices.

* **Endpoint:** `POST /api/meter-reading`
* **Auth Required:** Yes

#### Request Body
```json
{
  "consumer_no": "3000027001",
  "current_reading": 12750.0,
  "reading_date": "2026-07-26",
  "notes": "Spot reading captured via Android App"
}
```

#### Response Body (`201 Created`)
```json
{
  "success": true,
  "message": "Meter reading recorded successfully",
  "reading": {
    "id": 1,
    "consumer_no": "3000027001",
    "previous_reading": 12500.0,
    "current_reading": 12750.0,
    "units_consumed": 250.0,
    "reading_date": "2026-07-26",
    "notes": "Spot reading captured via Android App"
  }
}
```

---

### 4.2 Get Consumer Reading History
* **Endpoint:** `GET /api/meter-reading/{consumer_no}`
* **Auth Required:** Yes

#### Response Body (`200 OK`)
```json
{
  "success": true,
  "consumer_no": "3000027001",
  "readings": [
    {
      "id": 1,
      "previous_reading": 12500.0,
      "current_reading": 12750.0,
      "units_consumed": 250.0,
      "reading_date": "2026-07-26"
    }
  ]
}
```

---

## 🧾 5. Billing & Invoice APIs (`/api/billing`)

### 5.1 Generate Bill
Calculates energy charges, duty, taxes, arrears, and returns itemized invoice with PDF download link.

* **Endpoint:** `POST /api/billing/generate`
* **Auth Required:** Yes

#### Request Body
```json
{
  "consumer_no": "3000027001",
  "current_reading": 12750.0
}
```

#### Response Body (`201 Created`)
```json
{
  "success": true,
  "bill_number": "CPDL000001",
  "consumer_no": "3000027001",
  "consumer_name": "Rahul Sharma",
  "total_bill": 1576.25,
  "pdf_url": "generated_bills/CPDL000001.pdf",
  "bill_details": {
    "bill_number": "CPDL000001",
    "units_consumed": 250.0,
    "energy_charge": 1375.0,
    "fixed_charge": 100.0,
    "electricity_duty": 68.75,
    "fppca": 62.5,
    "mc_tax": 10.0,
    "arrears": 0.0,
    "total_bill": 1576.25,
    "due_date": "2026-08-10"
  },
  "electricity_bill": {
    "id": 1,
    "utility_name": "Central Power Distribution Limited (CPDL)",
    "consumer_no": "3000027001",
    "bill_no": "CPDL000001",
    "units_import_kwh": 250.0,
    "total_charges": 1576.25,
    "net_payable": 1576.25
  }
}
```

---

### 5.2 List & Search Comprehensive Electricity Bills
* **Endpoint:** `GET /api/billing/electricity-bill`
* **Auth Required:** Yes
* **Query Parameters:** `consumer_no`, `bill_no`, `page`, `per_page`

#### Response Body (`200 OK`)
```json
{
  "success": true,
  "items": [
    {
      "id": 1,
      "utility_name": "Central Power Distribution Limited (CPDL)",
      "consumer_name": "Rahul Sharma",
      "consumer_no": "3000027001",
      "bill_no": "CPDL000001",
      "tariff_category": "LTDS-II",
      "units_import_kwh": 250.0,
      "energy_charges": 1375.0,
      "total_charges": 1576.25,
      "net_payable": 1576.25,
      "created_at": "2026-07-26T23:00:00.000Z"
    }
  ],
  "total": 1,
  "page": 1,
  "pages": 1,
  "per_page": 20
}
```

---

### 5.3 Fetch Single Electricity Bill by ID
* **Endpoint:** `GET /api/billing/electricity-bill/{id}`
* **Auth Required:** Yes

#### Response Body (`200 OK`)
```json
{
  "success": true,
  "electricity_bill": {
    "id": 1,
    "utility_name": "Central Power Distribution Limited (CPDL)",
    "consumer_no": "3000027001",
    "bill_no": "CPDL000001",
    "consumer_name": "Rahul Sharma",
    "net_payable": 1576.25
  }
}
```

---

## 📊 6. Analytical Reports APIs (`/api/reports`)

### 6.1 Daily Billing Summary
* **Endpoint:** `GET /api/reports/daily`
* **Auth Required:** Yes

#### Response Body (`200 OK`)
```json
{
  "success": true,
  "date": "2026-07-26",
  "bills_generated": 5,
  "total_revenue": 8450.0,
  "total_units_consumed": 1420.0
}
```

---

### 6.2 Monthly Billing Summary
* **Endpoint:** `GET /api/reports/monthly`
* **Auth Required:** Yes

#### Response Body (`200 OK`)
```json
{
  "success": true,
  "month": "July 2026",
  "total_bills": 42,
  "total_revenue": 68400.0,
  "total_units_consumed": 11500.0
}
```

---

## 🗺️ 7. Meter Reader (MR) Assignment APIs (`/api/mr-assignment`)

### 7.1 Assign Consumer to Meter Reader
Maps a specific consumer to a meter reader with route and sequence order.

* **Endpoint:** `POST /api/mr-assignment`
* **Auth Required:** Yes

#### Request Body
```json
{
  "mr_id": 3,
  "consumer_no": "3000027001",
  "route_code": "ROUTE-SOUTH-01",
  "sequence_order": 1,
  "status": "ACTIVE"
}
```

#### Response Body (`201 Created`)
```json
{
  "success": true,
  "message": "Consumer successfully assigned to Meter Reader",
  "assignment": {
    "id": 1,
    "mr_id": 3,
    "mr_username": "reader1",
    "mr_email": "reader1@electricity.gov.in",
    "consumer_no": "3000027001",
    "consumer_name": "Rahul Sharma",
    "address": "House 102, Sector 15, Faridabad, Haryana",
    "meter_no": "MTR-889901",
    "tariff_category": "LTDS-II",
    "assigned_date": "2026-07-27",
    "route_code": "ROUTE-SOUTH-01",
    "sequence_order": 1,
    "status": "ACTIVE"
  }
}
```

---

### 7.2 Bulk Assign Consumers
Assigns a list of consumer numbers to a single Meter Reader at once.

* **Endpoint:** `POST /api/mr-assignment/bulk-assign`
* **Auth Required:** Yes

#### Request Body
```json
{
  "mr_id": 3,
  "consumer_nos": ["3000027001", "3000027002", "3000027003"],
  "route_code": "ROUTE-SOUTH-01"
}
```

---

### 7.3 Get Assigned Consumers for Meter Reader
Fetches all active consumer route assignments assigned to the specified Meter Reader user ID.

* **Endpoint:** `GET /api/mr-assignment/mr/{mr_id}`
* **Auth Required:** Yes

#### Response Body (`200 OK`)
```json
{
  "success": true,
  "mr_id": 3,
  "mr_username": "reader1",
  "total_assigned": 3,
  "assignments": [
    {
      "id": 1,
      "mr_id": 3,
      "consumer_no": "3000027001",
      "consumer_name": "Rahul Sharma",
      "route_code": "ROUTE-SOUTH-01",
      "sequence_order": 1,
      "status": "ACTIVE"
    }
  ]
}
```

---

### 7.4 Delete / Unassign Mapping
* **Endpoint:** `DELETE /api/mr-assignment/{id}`
* **Auth Required:** Yes

#### Response Body (`200 OK`)
```json
{
  "success": true,
  "message": "Assignment removed successfully"
}
```

---

## 📱 8. Kotlin (Android) Retrofit Implementation Example

### Retrofit Service Interface (`ApiService.kt`)
```kotlin
import retrofit2.Response
import retrofit2.http.*

interface ApiService {

    @POST("auth/login")
    suspend fun login(@Body request: LoginRequest): Response<LoginResponse>

    @GET("auth/me")
    suspend fun getProfile(): Response<ProfileResponse>

    @GET("consumer/master")
    suspend fun getConsumers(
        @Query("q") query: String? = null,
        @Query("page") page: Int = 1
    ): Response<ConsumerListResponse>

    @POST("meter-reading")
    suspend fun postMeterReading(
        @Body request: MeterReadingRequest
    ): Response<MeterReadingResponse>

    @POST("billing/generate")
    suspend fun generateBill(
        @Body request: GenerateBillRequest
    ): Response<GenerateBillResponse>
}
```

### OkHttp Authentication Interceptor (`AuthInterceptor.kt`)
```kotlin
import okhttp3.Interceptor
import okhttp3.Response

class AuthInterceptor(private val tokenProvider: () -> String?) : Interceptor {
    override fun intercept(chain: Interceptor.Chain): Response {
        val original = chain.request()
        val token = tokenProvider()
        
        return if (!token.isNullOrEmpty()) {
            val authenticatedRequest = original.newBuilder()
                .header("Authorization", "Bearer $token")
                .header("Content-Type", "application/json")
                .header("Accept", "application/json")
                .build()
            chain.proceed(authenticatedRequest)
        } else {
            chain.proceed(original)
        }
    }
}
```

---

## ❌ 8. Standard Error Responses

### 400 Bad Request
```json
{
  "success": false,
  "message": "Missing required field: current_reading"
}
```

### 401 Unauthorized
```json
{
  "success": false,
  "message": "Invalid or expired token"
}
```

### 404 Not Found
```json
{
  "success": false,
  "message": "Consumer not found with consumer_no: 999999999"
}
```

---

*Document compiled and maintained for Central Power Distribution Limited Android App Integration.*
