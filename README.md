# SmartStock — Smart Inventory & Order Management System

A focused full-stack inventory and order management application built for the **Yantrikisoft Pvt Ltd** internship assignment (Backend Developer role, with a React admin dashboard included).

- **Backend:** Node.js, JavaScript, Express 5, MySQL 8.4 (`mysql2/promise`), JWT, `bcryptjs`, Zod, Swagger UI
- **Database:** Dockerized MySQL (`mysql:8.4`) with normalized 6-table relational schema
- **Frontend:** React 19 + Vite (JavaScript), served by Nginx inside Docker with `/api/` reverse proxy
- **Deployment:** Everything runs inside Docker via a single `docker compose up -d --build` command

---

## What It Does

Shopkeepers and staff can manage products, monitor live stock levels, process multi-item customer orders, track suppliers, view stock movement history, and monitor sales analytics:

- **Product Management:** Add, edit, archive (soft-delete), search by name/SKU, filter by category and low-stock status.
- **Inventory Management:** Stock-in and stock-out operations, full stock transaction ledger, and real-time low-stock alerts computed directly against each product's threshold.
- **Order Management:** Multi-item customer order creation inside a **MySQL transaction** (`SELECT ... FOR UPDATE` row locking ordered by product ID to prevent overselling and deadlocks), order status workflow (`pending` → `confirmed` → `delivered`), and transactional cancellation that automatically restores stock.
- **Supplier Management:** Add and list suppliers linked to active products.
- **Analytics Dashboard:** Total products, total units in stock, total orders, pending orders, total sales (excluding cancelled orders), low-stock count, and monthly sales bar chart.
- **Authentication & RBAC:** JWT authentication with `admin` and `staff` roles (`admin` manages products, suppliers, and staff accounts; both roles manage stock movements, orders, and analytics).

---

## Project Structure

```text
Yantrikisoft_Backend/
├── docker-compose.yml       # Runs MySQL + Express backend + React/Nginx frontend
├── database/
│   ├── schema.sql           # 6-table MySQL DDL with FKs, indexes & CHECK constraints
│   └── seed.sql             # Local demo data (users, suppliers, products, orders)
├── backend/
│   ├── Dockerfile
│   ├── .env.example
│   ├── requests.http        # Sample REST requests
│   ├── src/
│   │   ├── config/          # env loader & mysql2 pool + transaction helper
│   │   ├── middleware/      # JWT auth, role guard, Zod validation, error handler
│   │   ├── modules/         # auth, products, suppliers, inventory, orders, analytics
│   │   ├── docs/openapi.js  # OpenAPI 3.0 spec served at /api/docs
│   │   ├── app.js
│   │   └── server.js
│   └── tests/api.test.js    # Integration tests (node:test)
└── frontend/
    ├── Dockerfile           # Multi-stage Vite build + Nginx server
    ├── nginx.conf           # SPA fallback + /api/ reverse proxy to backend container
    ├── .env.example
    └── src/                 # React dashboard (Login, Dashboard, Products, Orders, Inventory, Suppliers, Staff)
```

---

## How to Run (All in Docker)

### Prerequisites
- **Docker** (with Docker Compose)

### Start Everything With One Command
From the repository root:
```bash
docker compose up -d --build
```
Docker automatically starts all three containers with healthchecks:
1. **`smartstock-mysql`** (`mysql:8.4` on port `3306`) — initializes [database/schema.sql](database/schema.sql) and [database/seed.sql](database/seed.sql) on first boot.
2. **`smartstock-backend`** (Node.js/Express on port `5000`) — connects to `mysql` over the Docker network.
3. **`smartstock-frontend`** (React/Nginx on port `5173`) — serves the UI and proxies `/api/` to `backend:5000`.

### Open the App
- **Frontend Dashboard:** `http://localhost:5173`
- **API Base URL:** `http://localhost:5000/api` (also proxied at `http://localhost:5173/api`)
- **Swagger / OpenAPI Docs:** `http://localhost:5000/api/docs` (or `http://localhost:5173/api/docs`)
- **Health Check:** `http://localhost:5000/api/health`

### Useful Docker Commands
```bash
docker compose ps             # Check container status & health
docker compose logs -f        # Stream logs from all services
docker compose down           # Stop containers (keeps database data)
docker compose down -v        # Stop & wipe MySQL volume for a fresh re-seed
```

### Local Seeded Demo Accounts
*(Synthetic local development accounts only — change or remove before any real deployment.)*
- **Admin:** `admin@smartstock.local` / `Admin@123`
- **Staff:** `staff@smartstock.local` / `Staff@123`

### Environment Configuration
`docker-compose.yml` provides local development defaults so you can boot immediately. Before any non-local deployment, supply your own secrets via a `.env` file (gitignored) — see [backend/.env.example](backend/.env.example).

### Running Integration Tests
With the Docker stack running:
```bash
cd backend
npm test
```

---

## API Documentation & Sample Requests

- **Swagger / OpenAPI UI:** Visit `http://localhost:5000/api/docs` or `http://localhost:5173/api/docs`.
- **Ready-to-run HTTP requests:** See [backend/requests.http](backend/requests.http).

### Endpoint Overview
| Group | Method & Path | Access | Description |
|---|---|---|---|
| Health | `GET /api/health` | Public | Server & MySQL connectivity |
| Auth | `POST /api/auth/login` | Public | Returns JWT + user profile |
| Auth | `GET /api/auth/me` | Auth | Current user |
| Auth | `POST /api/auth/register` | Admin | Create staff/admin account |
| Auth | `GET /api/auth/users` | Admin | List accounts |
| Products | `GET /api/products` | Auth | List with `search`, `category`, `lowStock=true` |
| Products | `GET /api/products/:id` | Auth | Product details |
| Products | `POST /api/products` | Admin | Create product (+ opening stock ledger entry) |
| Products | `PUT /api/products/:id` | Admin | Update product |
| Products | `DELETE /api/products/:id` | Admin | Soft-delete (archive) product |
| Suppliers | `GET /api/suppliers` | Auth | List suppliers & linked product counts |
| Suppliers | `POST /api/suppliers` | Admin | Add supplier |
| Inventory | `POST /api/inventory/stock-in` | Auth | Add stock + record transaction |
| Inventory | `POST /api/inventory/stock-out` | Auth | Deduct stock (prevents negative) + log |
| Inventory | `GET /api/inventory/transactions` | Auth | Filterable stock ledger |
| Inventory | `GET /api/inventory/alerts` | Auth | Products at/below `low_stock_threshold` |
| Orders | `POST /api/orders` | Auth | Transactional multi-item order + stock deduct |
| Orders | `GET /api/orders` | Auth | List with `status` & `search` filters |
| Orders | `GET /api/orders/:id` | Auth | Order details + line items |
| Orders | `PATCH /api/orders/:id/status` | Auth | `pending → confirmed → delivered` |
| Orders | `POST /api/orders/:id/cancel` | Auth | Cancel & restore stock atomically |
| Analytics | `GET /api/analytics/summary` | Auth | KPI summary counts & sales |
| Analytics | `GET /api/analytics/monthly-sales` | Auth | Monthly revenue & order counts |

---

## What I Would Improve With More Time
- **Idempotency keys** on `POST /api/orders` so network retries never create duplicate orders.
- **Database migrations** (e.g., Knex or Flyway) instead of a single init SQL script, plus a separate `supplier_purchases` purchase-order module.
- **Pagination & sorting** across product, order, and inventory transaction endpoints.
- **Rate limiting, refresh tokens, and structured logging** (e.g., `pino` + `express-rate-limit`).
- **AWS Deployment:** Deploy backend/frontend containers on AWS ECS/App Runner with Amazon RDS (MySQL), S3 + CloudFront (optional static hosting), and AWS Secrets Manager for credentials.
- **Automated CI & frontend component tests** (GitHub Actions running backend tests and Docker builds on every push).

---

## AI Tools Used
- **Antigravity (AI coding assistant):** Used to plan the trimmed 6-table MySQL schema and REST API structure, scaffold the Express backend and React Vite dashboard, write Dockerfiles/Nginx/Docker Compose configs, generate OpenAPI documentation and `requests.http` samples, and verify the containerized stack end to end. All architecture choices, security checks, and testing flows were reviewed and verified locally.
