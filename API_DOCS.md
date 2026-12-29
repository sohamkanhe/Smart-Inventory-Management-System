# SmartStock API Documentation & Sample Requests

- **Base URL:** `http://localhost:5000/api` (also proxied at `http://localhost:5173/api`)
- **Interactive Swagger UI:** `http://localhost:5000/api/docs` (or `http://localhost:5173/api/docs`)
- **REST Client File:** [backend/requests.http](backend/requests.http)

---

## Authentication

Protected routes require a JWT Bearer token obtained from `POST /api/auth/login`:

```text
Authorization: Bearer <TOKEN>
```

### Local Seeded Demo Accounts
*(Synthetic local development accounts only.)*
- **Admin:** `admin@smartstock.local` / `Admin@123`
- **Staff:** `staff@smartstock.local` / `Staff@123`

---

## Endpoint Reference

| Group | Method & Path | Access | Description |
|---|---|---|---|
| Health | `GET /api/health` | Public | Server & MySQL connectivity |
| Auth | `POST /api/auth/login` | Public | Returns JWT + user profile |
| Auth | `GET /api/auth/me` | Auth | Current authenticated user |
| Auth | `POST /api/auth/register` | Admin | Create staff/admin account |
| Auth | `GET /api/auth/users` | Admin | List all accounts |
| Products | `GET /api/products` | Auth | List with `search`, `category`, `lowStock=true` |
| Products | `GET /api/products/:id` | Auth | Product details |
| Products | `POST /api/products` | Admin | Create product (+ opening stock ledger entry) |
| Products | `PUT /api/products/:id` | Admin | Update product |
| Products | `PATCH /api/products/:id/threshold` | Admin | Update low-stock threshold |
| Products | `DELETE /api/products/:id` | Admin | Soft-delete (archive) product |
| Suppliers | `GET /api/suppliers` | Auth | List suppliers & linked product counts |
| Suppliers | `POST /api/suppliers` | Admin | Add supplier |
| Inventory | `POST /api/inventory/stock-in` | Auth | Add stock + record transaction |
| Inventory | `POST /api/inventory/stock-out` | Auth | Deduct stock (prevents negative) + log |
| Inventory | `GET /api/inventory/transactions` | Auth | Filterable stock ledger (`productId`, `type`) |
| Inventory | `GET /api/inventory/alerts` | Auth | Products at/below `low_stock_threshold` |
| Orders | `POST /api/orders` | Auth | Transactional multi-item order + stock deduct |
| Orders | `GET /api/orders` | Auth | List with `status` & `search` filters |
| Orders | `GET /api/orders/:id` | Auth | Order details + line items |
| Orders | `PATCH /api/orders/:id/status` | Auth | `pending → confirmed → delivered` |
| Orders | `POST /api/orders/:id/cancel` | Auth | Cancel & restore stock atomically |
| Analytics | `GET /api/analytics/summary` | Auth | KPI summary counts & sales |
| Analytics | `GET /api/analytics/sales?period=` | Auth | `daily`, `weekly`, or `monthly` sales chart data |
| Analytics | `GET /api/analytics/monthly-sales` | Auth | Monthly revenue & order counts |
| AI Chat | `POST /api/chat/ask` | Auth | Gemini NL→SQL query (read-only) + save to user history |
| AI Chat | `GET /api/chat/history` | Auth | Get only the logged-in user's chat history |
| AI Chat | `DELETE /api/chat/history` | Auth | Clear only the logged-in user's chat history |

---

## Response Format

All endpoints return JSON in a consistent envelope:

**Success:**
```json
{
  "success": true,
  "data": { }
}
```

**Error:**
```json
{
  "success": false,
  "message": "Insufficient stock for Ergonomic Bluetooth Mouse (EL-MS-204). Available: 6, requested: 10."
}
```

Common HTTP status codes: `200`, `201`, `400` (validation error), `401` (missing/invalid token), `403` (admin role required), `404` (not found), `409` (insufficient stock / duplicate SKU / invalid state transition).

---

## Sample Requests (`curl`)

### 1. Health Check
```bash
curl http://localhost:5000/api/health
```

### 2. Login (Get JWT Token)
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@smartstock.local","password":"Admin@123"}'
```

### 3. Get Current Profile
```bash
curl http://localhost:5000/api/auth/me \
  -H "Authorization: Bearer <TOKEN>"
```

### 4. Create Staff Account (Admin only)
```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Priya Patel",
    "email": "priya@smartstock.local",
    "password": "Staff@1234",
    "role": "staff"
  }'
```

### 5. List Low-Stock Products
```bash
curl "http://localhost:5000/api/products?lowStock=true" \
  -H "Authorization: Bearer <TOKEN>"
```

### 6. Create a Product (Admin only)
```bash
curl -X POST http://localhost:5000/api/products \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "sku": "EL-MN-901",
    "name": "27-inch IPS Monitor",
    "category": "Electronics",
    "price": 12499,
    "stock_qty": 15,
    "low_stock_threshold": 5,
    "supplier_id": 1
  }'
```

### 7. Update Low-Stock Threshold (Admin only)
```bash
curl -X PATCH http://localhost:5000/api/products/1/threshold \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"low_stock_threshold": 15}'
```

### 8. Record Stock In
```bash
curl -X POST http://localhost:5000/api/inventory/stock-in \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"product_id": 2, "quantity": 10, "notes": "Restock delivery batch #42"}'
```

### 9. Record Stock Out
```bash
curl -X POST http://localhost:5000/api/inventory/stock-out \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"product_id": 1, "quantity": 2, "notes": "Damaged unit write-off"}'
```

### 10. Low-Stock Alerts & Transaction History
```bash
curl http://localhost:5000/api/inventory/alerts \
  -H "Authorization: Bearer <TOKEN>"

curl "http://localhost:5000/api/inventory/transactions?type=order_deduct" \
  -H "Authorization: Bearer <TOKEN>"
```

### 11. Create a Customer Order (Transactional Stock Deduction)
```bash
curl -X POST http://localhost:5000/api/orders \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "customer_name": "Rohan Enterprises",
    "items": [
      { "product_id": 1, "quantity": 2 },
      { "product_id": 5, "quantity": 5 }
    ]
  }'
```

### 12. Confirm an Order
```bash
curl -X PATCH http://localhost:5000/api/orders/7/status \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"status": "confirmed"}'
```

### 13. Cancel an Order (Restores Stock Atomically)
```bash
curl -X POST http://localhost:5000/api/orders/7/cancel \
  -H "Authorization: Bearer <TOKEN>"
```

### 14. Analytics Summary & Sales Chart (`daily` | `weekly` | `monthly`)
```bash
curl http://localhost:5000/api/analytics/summary \
  -H "Authorization: Bearer <TOKEN>"

curl "http://localhost:5000/api/analytics/sales?period=weekly" \
  -H "Authorization: Bearer <TOKEN>"
```

### 15. AI Chat Assistant (Per-User NL→SQL via Gemini)
*(Requires `GEMINI_API_KEY` set in `.env` — never commit a real key.)*
```bash
curl -X POST http://localhost:5000/api/chat/ask \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"question":"Which products are currently low on stock?"}'

# Fetch only the logged-in user's private chat history
curl http://localhost:5000/api/chat/history \
  -H "Authorization: Bearer <TOKEN>"

# Clear only the logged-in user's private chat history
curl -X DELETE http://localhost:5000/api/chat/history \
  -H "Authorization: Bearer <TOKEN>"
```
