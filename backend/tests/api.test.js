const test = require('node:test');
const assert = require('node:assert/strict');

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:5000/api';

async function api(path, options = {}, token = null) {
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };
  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  const body = await res.json();
  return { status: res.status, body };
}

test('SmartStock API end-to-end flows', async (t) => {
  let adminToken;
  let staffToken;
  let createdProductId;
  let createdOrderId;

  await t.test('health check connects to MySQL', async () => {
    const res = await api('/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.database, 'connected');
  });

  await t.test('unauthenticated requests are rejected with 401', async () => {
    const res = await api('/products');
    assert.equal(res.status, 401);
  });

  await t.test('admin and staff login return JWT tokens', async () => {
    const admin = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@smartstock.local', password: 'Admin@123' }),
    });
    assert.equal(admin.status, 200);
    assert.equal(admin.body.data.user.role, 'admin');
    adminToken = admin.body.data.token;

    const staff = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'staff@smartstock.local', password: 'Staff@123' }),
    });
    assert.equal(staff.status, 200);
    assert.equal(staff.body.data.user.role, 'staff');
    staffToken = staff.body.data.token;
  });

  await t.test('staff cannot create products (403 RBAC)', async () => {
    const res = await api(
      '/products',
      {
        method: 'POST',
        body: JSON.stringify({
          sku: `TST-FORB-${Date.now()}`,
          name: 'Blocked Product',
          category: 'Test',
          price: 100,
          stock_qty: 5,
        }),
      },
      staffToken
    );
    assert.equal(res.status, 403);
  });

  await t.test('admin creates product with opening stock transaction', async () => {
    const res = await api(
      '/products',
      {
        method: 'POST',
        body: JSON.stringify({
          sku: `TST-${Date.now()}`,
          name: 'Test Wireless Charger',
          category: 'Electronics',
          price: 999,
          stock_qty: 10,
          low_stock_threshold: 6,
          supplier_id: 1,
        }),
      },
      adminToken
    );
    assert.equal(res.status, 201);
    createdProductId = res.body.data.id;
    assert.equal(res.body.data.stock_qty, 10);
  });

  await t.test('order creation deducts stock atomically and triggers low-stock alert', async () => {
    const orderRes = await api(
      '/orders',
      {
        method: 'POST',
        body: JSON.stringify({
          customer_name: 'Automated Test Customer',
          items: [{ product_id: createdProductId, quantity: 6 }],
        }),
      },
      staffToken
    );
    assert.equal(orderRes.status, 201);
    createdOrderId = orderRes.body.data.id;
    assert.equal(orderRes.body.data.total_amount, 5994);
    assert.equal(orderRes.body.data.low_stock_alerts.length, 1);

    const productRes = await api(`/products/${createdProductId}`, {}, staffToken);
    assert.equal(productRes.body.data.stock_qty, 4);
    assert.equal(productRes.body.data.is_low_stock, true);
  });

  await t.test('order exceeding available stock is rolled back with 409', async () => {
    const res = await api(
      '/orders',
      {
        method: 'POST',
        body: JSON.stringify({
          customer_name: 'Oversell Attempt',
          items: [{ product_id: createdProductId, quantity: 50 }],
        }),
      },
      staffToken
    );
    assert.equal(res.status, 409);

    const productRes = await api(`/products/${createdProductId}`, {}, staffToken);
    assert.equal(productRes.body.data.stock_qty, 4);
  });

  await t.test('cancelling an order restores stock atomically and blocks double cancel', async () => {
    const cancelRes = await api(`/orders/${createdOrderId}/cancel`, { method: 'POST' }, staffToken);
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.body.data.status, 'cancelled');

    const productRes = await api(`/products/${createdProductId}`, {}, staffToken);
    assert.equal(productRes.body.data.stock_qty, 10);

    const secondCancel = await api(`/orders/${createdOrderId}/cancel`, { method: 'POST' }, staffToken);
    assert.equal(secondCancel.status, 409);
  });

  await t.test('analytics endpoints return summary and monthly sales', async () => {
    const summary = await api('/analytics/summary', {}, adminToken);
    assert.equal(summary.status, 200);
    assert.ok(summary.body.data.total_products >= 1);

    const monthly = await api('/analytics/monthly-sales', {}, adminToken);
    assert.equal(monthly.status, 200);
    assert.ok(Array.isArray(monthly.body.data));
  });

  await t.test('cleanup archives synthetic test product', async () => {
    const del = await api(`/products/${createdProductId}`, { method: 'DELETE' }, adminToken);
    assert.equal(del.status, 200);
  });
});
