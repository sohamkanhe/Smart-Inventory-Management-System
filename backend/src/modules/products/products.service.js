const { pool, withTransaction } = require('../../config/db');
const AppError = require('../../utils/appError');

const PRODUCT_SELECT = `
  SELECT
    p.id,
    p.sku,
    p.name,
    p.category,
    p.price,
    p.stock_qty,
    p.low_stock_threshold,
    p.supplier_id,
    s.name AS supplier_name,
    p.is_active,
    (p.stock_qty <= p.low_stock_threshold) AS is_low_stock,
    p.created_at,
    p.updated_at
  FROM products p
  LEFT JOIN suppliers s ON s.id = p.supplier_id
`;

async function listProducts({ search, category, lowStock }) {
  const conditions = ['p.is_active = 1'];
  const params = [];

  if (search) {
    conditions.push('(p.name LIKE ? OR p.sku LIKE ?)');
    const term = `%${search}%`;
    params.push(term, term);
  }

  if (category) {
    conditions.push('p.category = ?');
    params.push(category);
  }

  if (lowStock === 'true') {
    conditions.push('p.stock_qty <= p.low_stock_threshold');
  }

  const [rows] = await pool.query(
    `${PRODUCT_SELECT} WHERE ${conditions.join(' AND ')} ORDER BY p.created_at DESC`,
    params
  );

  return rows.map((row) => ({ ...row, is_low_stock: Boolean(row.is_low_stock) }));
}

async function getProductById(id) {
  const [rows] = await pool.query(`${PRODUCT_SELECT} WHERE p.id = ? AND p.is_active = 1 LIMIT 1`, [id]);
  if (!rows[0]) {
    throw new AppError(404, 'Product not found.');
  }
  return { ...rows[0], is_low_stock: Boolean(rows[0].is_low_stock) };
}

async function createProduct(data, userId) {
  return withTransaction(async (conn) => {
    const [result] = await conn.query(
      `INSERT INTO products
         (sku, name, category, price, stock_qty, low_stock_threshold, supplier_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        data.sku.toUpperCase(),
        data.name,
        data.category,
        data.price,
        data.stock_qty,
        data.low_stock_threshold,
        data.supplier_id || null,
      ]
    );

    if (data.stock_qty > 0) {
      await conn.query(
        `INSERT INTO inventory_transactions
           (product_id, type, quantity_change, notes, created_by)
         VALUES (?, 'stock_in', ?, 'Opening stock', ?)`,
        [result.insertId, data.stock_qty, userId]
      );
    }

    const [rows] = await conn.query(`${PRODUCT_SELECT} WHERE p.id = ? LIMIT 1`, [result.insertId]);
    return { ...rows[0], is_low_stock: Boolean(rows[0].is_low_stock) };
  });
}

async function updateProduct(id, data) {
  await getProductById(id);

  const fields = [];
  const params = [];

  if (data.sku !== undefined) {
    fields.push('sku = ?');
    params.push(data.sku.toUpperCase());
  }
  if (data.name !== undefined) {
    fields.push('name = ?');
    params.push(data.name);
  }
  if (data.category !== undefined) {
    fields.push('category = ?');
    params.push(data.category);
  }
  if (data.price !== undefined) {
    fields.push('price = ?');
    params.push(data.price);
  }
  if (data.low_stock_threshold !== undefined) {
    fields.push('low_stock_threshold = ?');
    params.push(data.low_stock_threshold);
  }
  if (data.supplier_id !== undefined) {
    fields.push('supplier_id = ?');
    params.push(data.supplier_id);
  }

  params.push(id);
  await pool.query(`UPDATE products SET ${fields.join(', ')} WHERE id = ?`, params);
  return getProductById(id);
}

async function deleteProduct(id) {
  const [result] = await pool.query(
    'UPDATE products SET is_active = 0 WHERE id = ? AND is_active = 1',
    [id]
  );
  if (result.affectedRows === 0) {
    throw new AppError(404, 'Product not found.');
  }
  return { deleted: true, id: Number(id) };
}

module.exports = {
  listProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
};
