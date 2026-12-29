const { pool, withTransaction } = require('../../config/db');
const AppError = require('../../utils/appError');

async function adjustStock({ productId, quantity, type, notes, userId }) {
  return withTransaction(async (conn) => {
    const [rows] = await conn.query(
      'SELECT id, name, sku, stock_qty, low_stock_threshold FROM products WHERE id = ? AND is_active = 1 FOR UPDATE',
      [productId]
    );
    const product = rows[0];
    if (!product) {
      throw new AppError(404, 'Product not found.');
    }

    const delta = type === 'stock_in' ? quantity : -quantity;
    const newStock = product.stock_qty + delta;

    if (newStock < 0) {
      throw new AppError(
        409,
        `Insufficient stock for ${product.name}. Available: ${product.stock_qty}, requested: ${quantity}.`
      );
    }

    await conn.query('UPDATE products SET stock_qty = ? WHERE id = ?', [newStock, product.id]);

    await conn.query(
      `INSERT INTO inventory_transactions
         (product_id, type, quantity_change, notes, created_by)
       VALUES (?, ?, ?, ?, ?)`,
      [
        product.id,
        type,
        delta,
        notes && notes.length > 0 ? notes : type === 'stock_in' ? 'Manual stock-in' : 'Manual stock-out',
        userId,
      ]
    );

    return {
      product_id: product.id,
      sku: product.sku,
      name: product.name,
      previous_stock: product.stock_qty,
      new_stock: newStock,
      low_stock_threshold: product.low_stock_threshold,
      is_low_stock: newStock <= product.low_stock_threshold,
    };
  });
}

async function listTransactions({ productId, type }) {
  const conditions = [];
  const params = [];

  if (productId) {
    conditions.push('t.product_id = ?');
    params.push(productId);
  }
  if (type) {
    conditions.push('t.type = ?');
    params.push(type);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT
       t.id,
       t.product_id,
       p.sku,
       p.name AS product_name,
       t.type,
       t.quantity_change,
       t.notes,
       t.created_by,
       u.name AS created_by_name,
       t.created_at
     FROM inventory_transactions t
     JOIN products p ON p.id = t.product_id
     LEFT JOIN users u ON u.id = t.created_by
     ${whereClause}
     ORDER BY t.created_at DESC, t.id DESC
     LIMIT 200`,
    params
  );

  return rows;
}

async function getLowStockAlerts() {
  const [rows] = await pool.query(
    `SELECT
       p.id,
       p.sku,
       p.name,
       p.category,
       p.stock_qty,
       p.low_stock_threshold,
       (p.low_stock_threshold - p.stock_qty) AS deficit,
       s.name AS supplier_name,
       s.phone AS supplier_phone
     FROM products p
     LEFT JOIN suppliers s ON s.id = p.supplier_id
     WHERE p.is_active = 1 AND p.stock_qty <= p.low_stock_threshold
     ORDER BY p.stock_qty ASC, (p.low_stock_threshold - p.stock_qty) DESC`
  );
  return rows;
}

module.exports = {
  adjustStock,
  listTransactions,
  getLowStockAlerts,
};
