# Parking Management System — Backend

A modular FastAPI + PostgreSQL + SQLAlchemy 2.x backend for managing parking slots, vehicle entries/exits, automatic slot allocation, backend-calculated parking charges, payments, and real-time dashboard statistics.

## Tech Stack

- **Python**: 3.12+
- **Web Framework**: FastAPI
- **Database**: PostgreSQL 16 (with Docker Compose support)
- **ORM & Migrations**: SQLAlchemy 2.x, Alembic
- **Validation & Settings**: Pydantic v2, `pydantic-settings`
- **Testing**: Pytest, `httpx` (`TestClient`)

## Project Structure

```text
PARKING_MANAGEMENT_SYSTEM/
├── alembic/
│   ├── versions/
│   │   └── 8a3ef87e364a_initial_schema.py
│   ├── env.py
│   └── script.py.mako
├── app/
│   ├── api/
│   │   └── v1/
│   │       ├── dashboard.py
│   │       ├── parking.py
│   │       ├── payments.py
│   │       ├── router.py
│   │       ├── slots.py
│   │       └── vehicles.py
│   ├── core/
│   │   ├── config.py
│   │   ├── database.py
│   │   └── exceptions.py
│   ├── models/
│   │   ├── enums.py
│   │   ├── parking_rate.py
│   │   ├── parking_session.py
│   │   ├── parking_slot.py
│   │   ├── payment.py
│   │   └── vehicle.py
│   ├── schemas/
│   │   ├── common.py
│   │   ├── dashboard.py
│   │   ├── parking.py
│   │   ├── payment.py
│   │   ├── rate.py
│   │   ├── slot.py
│   │   └── vehicle.py
│   ├── services/
│   │   ├── dashboard_service.py
│   │   ├── parking_service.py
│   │   ├── payment_service.py
│   │   ├── rate_service.py
│   │   ├── slot_service.py
│   │   └── vehicle_service.py
│   └── main.py
├── tests/
│   ├── conftest.py
│   ├── test_charges_and_payments.py
│   ├── test_concurrency_and_transactions.py
│   └── test_parking_flow.py
├── .env.example
├── .gitignore
├── alembic.ini
├── docker-compose.yml
└── requirements.txt
```

## Setup & Database Configuration

### 1. Create Virtual Environment & Install Dependencies

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and update credentials if needed:

```powershell
Copy-Item .env.example .env
```

Default PostgreSQL connection string in `.env.example`:

```env
DATABASE_URL=postgresql+psycopg://postgres:postgres@localhost:5432/parking_db
```

### 3. Start PostgreSQL (Docker Compose)

```powershell
docker compose up -d
```

Alternatively, create the database `parking_db` on an existing PostgreSQL instance and set `DATABASE_URL` in `.env`.

### 4. Run Alembic Migrations

```powershell
.\.venv\Scripts\python.exe -m alembic upgrade head
```

To roll back the migration:

```powershell
.\.venv\Scripts\python.exe -m alembic downgrade base
```

### 5. Run the Backend Server

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Interactive API docs will be available at:
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`
- Health check: `http://localhost:8000/health`

## Running Automated Tests

Tests use isolated per-test SQLite databases configured in `tests/conftest.py` (no external DB required to run the test suite):

```powershell
.\.venv\Scripts\python.exe -m pytest -v
```

## API Endpoints (`/api/v1`)

| Resource | Method | Endpoint | Description |
| --- | --- | --- | --- |
| Slots | `POST` | `/api/v1/slots` | Create a parking slot |
| Slots | `GET` | `/api/v1/slots` | List slots (`status`, `vehicle_type`, `floor`, `is_active`) |
| Slots | `GET` | `/api/v1/slots/available` | List available active slots |
| Slots | `GET` | `/api/v1/slots/occupied` | List occupied slots |
| Slots | `GET` | `/api/v1/slots/{slot_id}` | Get slot by ID |
| Slots | `PATCH` | `/api/v1/slots/{slot_id}` | Update slot (protected against active sessions) |
| Vehicles | `POST` | `/api/v1/vehicles` | Register a vehicle |
| Vehicles | `GET` | `/api/v1/vehicles` | List or search vehicles |
| Vehicles | `GET` | `/api/v1/vehicles/{registration_number}` | Get vehicle by normalized registration |
| Parking | `POST` | `/api/v1/parking/entry` | Register entry & allocate slot atomically |
| Parking | `POST` | `/api/v1/parking/exit` | Register exit, compute fee, release slot |
| Parking | `GET` | `/api/v1/parking/sessions` | List sessions & search history by registration |
| Parking | `GET` | `/api/v1/parking/sessions/{session_id}` | Get session details |
| Rates | `PUT` / `POST` | `/api/v1/parking/rates` | Create or update rate for a vehicle type |
| Rates | `GET` | `/api/v1/parking/rates` | List configured parking rates |
| Payments | `POST` | `/api/v1/payments` | Process payment for a completed session |
| Payments | `POST` | `/api/v1/payments/fail` | Record a failed payment attempt |
| Payments | `GET` | `/api/v1/payments` | List payment records |
| Dashboard | `GET` | `/api/v1/dashboard/stats` | Real-time occupancy & revenue statistics |

## Key Business Rules & Design Policies

- **Timezone Policy**: All timestamps (`entry_time`, `exit_time`, `paid_at`, `created_at`, `updated_at`) are stored and compared in **UTC** (`DateTime(timezone=True)`).
- **Registration Normalization**: Whitespace and hyphens are stripped and characters are uppercased (e.g., `mh-12 ab 1234` → `MH12AB1234`).
- **Concurrency & Transaction Safety**:
  - Slot allocation uses `SELECT ... FOR UPDATE SKIP LOCKED` on PostgreSQL plus an atomic conditional `UPDATE ... WHERE status = 'AVAILABLE'` check.
  - Partial unique indexes (`uq_active_vehicle_session`, `uq_active_slot_session`, `uq_paid_session_payment`) enforce uniqueness invariants at the database level.
  - Slot release happens inside the exit transaction and is rolled back if commit fails.
- **Backend-Only Fee Calculation**: Parking charges are computed exclusively by the backend from stored `entry_time`, `exit_time`, and `ParkingRate` rules; frontend-submitted fees are never accepted.
