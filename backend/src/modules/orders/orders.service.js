const crypto = require('crypto');
const { pool, withTransaction } = require('../../config/db');
const AppError = require('../../utils/appError');

const ALLOWED_TRANSITIONS = {
  pending: ['confirmed'],
  confirmed: ['delivered'],
  delivered: [],
  cancelled: [],
};

function generateOrderNumber() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `ORD-${datePart}-${randomPart}`;
}

function mergeOrderItems(items) {
  const map = new Map();
  for (const item of items) {
    const existing = map.get(item.product_id) || 0;
    map.set(item.product_id, existing + item.quantity);
  }
  // Sort by product_id ascending to keep row-lock order deterministic and avoid deadlocks
  return Array.from(map.entries())
    .map(([product_id, quantity]) => ({ product_id, quantity }))
    .sort((a, b) => a.product_id - b.product_id);
}

async function createOrder({ customer_name, items }, userId) {
  const mergedItems = mergeOrderItems(items);

  return withTransaction(async (conn) => {
    const productIds = mergedItems.map((item) => item.product_id);
    const placeholders = productIds.map(() => '?').join(', ');

    const [productRows] = await conn.query(
      `SELECT id, sku, name, price, stock_qty, low_stock_threshold, is_active
       FROM products
       WHERE id IN (${placeholders})
       ORDER BY id ASC
       FOR UPDATE`,
      productIds
    );

    const productMap = new Map(productRows.map((row) => [row.id, row]));
    let totalAmount = 0;
    const preparedItems = [];
    const lowStockTriggered = [];

    for (const item of mergedItems) {
      const product = productMap.get(item.product_id);
      if (!product || !product.is_active) {
        throw new AppError(404, `Product ID ${item.product_id} was not found.`);
      }
      if (product.stock_qty < item.quantity) {
        throw new AppError(
          409,
          `Insufficient stock for ${product.name} (${product.sku}). Available: ${product.stock_qty}, requested: ${item.quantity}.`
        );
      }

      const unitPrice = Number(product.price);
      totalAmount += unitPrice * item.quantity;
      preparedItems.push({
        product_id: product.id,
        sku: product.sku,
        name: product.name,
        quantity: item.quantity,
        unit_price: unitPrice,
        new_stock: product.stock_qty - item.quantity,
        low_stock_threshold: product.low_stock_threshold,
      });
    }

    totalAmount = Number(totalAmount.toFixed(2));
    const orderNumber = generateOrderNumber();

    const [orderResult] = await conn.query(
      `INSERT INTO orders (order_number, customer_name, status, total_amount, created_by)
       VALUES (?, ?, 'pending', ?, ?)`,
      [orderNumber, customer_name, totalAmount, userId]
    );
    const orderId = orderResult.insertId;

    for (const line of preparedItems) {
      await conn.query(
        `INSERT INTO order_items (order_id, product_id, quantity, unit_price)
         VALUES (?, ?, ?, ?)`,
        [orderId, line.product_id, line.quantity, line.unit_price]
      );

      await conn.query('UPDATE products SET stock_qty = ? WHERE id = ?', [
        line.new_stock,
        line.product_id,
      ]);

      await conn.query(
        `INSERT INTO inventory_transactions
           (product_id, type, quantity_change, notes, created_by)
         VALUES (?, 'order_deduct', ?, ?, ?)`,
        [line.product_id, -line.quantity, `Order ${orderNumber}`, userId]
      );

      if (line.new_stock <= line.low_stock_threshold) {
        lowStockTriggered.push({
          product_id: line.product_id,
          sku: line.sku,
          name: line.name,
          stock_qty: line.new_stock,
          low_stock_threshold: line.low_stock_threshold,
        });
      }
    }

    const order = await fetchOrderWithItems(conn, orderId);
    return {
      ...order,
      low_stock_alerts: lowStockTriggered,
    };
  });
}

async function fetchOrderWithItems(connOrPool, orderId) {
  const [orderRows] = await connOrPool.query(
    `SELECT
       o.id,
       o.order_number,
       o.customer_name,
       o.status,
       o.total_amount,
       o.created_by,
       u.name AS created_by_name,
       o.created_at,
       o.updated_at
     FROM orders o
     LEFT JOIN users u ON u.id = o.created_by
     WHERE o.id = ?
     LIMIT 1`,
    [orderId]
  );

  const order = orderRows[0];
  if (!order) {
    throw new AppError(404, 'Order not found.');
  }

  const [itemRows] = await connOrPool.query(
    `SELECT
       oi.id,
       oi.product_id,
       p.sku,
       p.name AS product_name,
       oi.quantity,
       oi.unit_price,
       ROUND(oi.quantity * oi.unit_price, 2) AS line_total
     FROM order_items oi
     JOIN products p ON p.id = oi.product_id
     WHERE oi.order_id = ?
     ORDER BY oi.id ASC`,
    [orderId]
  );

  return {
    ...order,
    items: itemRows,
  };
}

async function listOrders({ status, search }) {
  const conditions = [];
  const params = [];

  if (status) {
    conditions.push('o.status = ?');
    params.push(status);
  }
  if (search) {
    conditions.push('(o.order_number LIKE ? OR o.customer_name LIKE ?)');
    const term = `%${search}%`;
    params.push(term, term);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT
       o.id,
       o.order_number,
       o.customer_name,
       o.status,
       o.total_amount,
       o.created_by,
       u.name AS created_by_name,
       o.created_at,
       o.updated_at,
       COALESCE(SUM(oi.quantity), 0) AS total_units,
       COUNT(oi.id) AS item_count
     FROM orders o
     LEFT JOIN users u ON u.id = o.created_by
     LEFT JOIN order_items oi ON oi.order_id = o.id
     ${whereClause}
     GROUP BY o.id
     ORDER BY o.created_at DESC, o.id DESC`,
    params
  );

  return rows;
}

async function getOrderById(orderId) {
  return fetchOrderWithItems(pool, orderId);
}

async function updateOrderStatus(orderId, nextStatus) {
  return withTransaction(async (conn) => {
    const [rows] = await conn.query(
      'SELECT id, status FROM orders WHERE id = ? FOR UPDATE',
      [orderId]
    );
    const order = rows[0];
    if (!order) {
      throw new AppError(404, 'Order not found.');
    }

    const allowed = ALLOWED_TRANSITIONS[order.status] || [];
    if (!allowed.includes(nextStatus)) {
      throw new AppError(
        409,
        `Cannot transition order from '${order.status}' to '${nextStatus}'.`
      );
    }

    await conn.query('UPDATE orders SET status = ? WHERE id = ?', [nextStatus, orderId]);
    return fetchOrderWithItems(conn, orderId);
  });
}

async function cancelOrder(orderId, userId) {
  return withTransaction(async (conn) => {
    const [rows] = await conn.query(
      'SELECT id, order_number, status FROM orders WHERE id = ? FOR UPDATE',
      [orderId]
    );
    const order = rows[0];
    if (!order) {
      throw new AppError(404, 'Order not found.');
    }

    if (order.status === 'cancelled') {
      throw new AppError(409, 'Order is already cancelled.');
    }
    if (order.status === 'delivered') {
      throw new AppError(409, 'Delivered orders cannot be cancelled.');
    }

    const [items] = await conn.query(
      'SELECT product_id, quantity FROM order_items WHERE order_id = ? ORDER BY product_id ASC',
      [orderId]
    );

    if (items.length > 0) {
      const productIds = items.map((item) => item.product_id);
      const placeholders = productIds.map(() => '?').join(', ');
      await conn.query(
        `SELECT id FROM products WHERE id IN (${placeholders}) ORDER BY id ASC FOR UPDATE`,
        productIds
      );

      for (const item of items) {
        await conn.query('UPDATE products SET stock_qty = stock_qty + ? WHERE id = ?', [
          item.quantity,
          item.product_id,
        ]);

        await conn.query(
          `INSERT INTO inventory_transactions
             (product_id, type, quantity_change, notes, created_by)
           VALUES (?, 'order_cancel', ?, ?, ?)`,
          [item.product_id, item.quantity, `Cancelled ${order.order_number}`, userId]
        );
      }
    }

    await conn.query("UPDATE orders SET status = 'cancelled' WHERE id = ?", [orderId]);
    return fetchOrderWithItems(conn, orderId);
  });
}

module.exports = {
  createOrder,
  listOrders,
  getOrderById,
  updateOrderStatus,
  cancelOrder,
};
