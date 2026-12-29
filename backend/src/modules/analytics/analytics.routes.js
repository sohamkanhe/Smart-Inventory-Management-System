const express = require('express');
const { pool } = require('../../config/db');
const asyncHandler = require('../../utils/asyncHandler');
const { authenticate } = require('../../middleware/auth');
const AppError = require('../../utils/appError');

const router = express.Router();

router.use(authenticate);

router.get(
  '/summary',
  asyncHandler(async (_req, res) => {
    const [[productStats]] = await pool.query(
      `SELECT
         COUNT(*) AS total_products,
         COALESCE(SUM(stock_qty), 0) AS total_units_in_stock,
         COUNT(CASE WHEN stock_qty <= low_stock_threshold THEN 1 END) AS low_stock_count
       FROM products
       WHERE is_active = 1`
    );

    const [[orderStats]] = await pool.query(
      `SELECT
         COUNT(*) AS total_orders,
         COUNT(CASE WHEN status = 'pending' THEN 1 END) AS pending_orders,
         COUNT(CASE WHEN status = 'confirmed' THEN 1 END) AS confirmed_orders,
         COUNT(CASE WHEN status = 'delivered' THEN 1 END) AS delivered_orders,
         COUNT(CASE WHEN status = 'cancelled' THEN 1 END) AS cancelled_orders,
         COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS total_sales
       FROM orders`
    );

    res.json({
      success: true,
      data: {
        total_products: Number(productStats.total_products),
        total_units_in_stock: Number(productStats.total_units_in_stock),
        low_stock_count: Number(productStats.low_stock_count),
        total_orders: Number(orderStats.total_orders),
        pending_orders: Number(orderStats.pending_orders),
        confirmed_orders: Number(orderStats.confirmed_orders),
        delivered_orders: Number(orderStats.delivered_orders),
        cancelled_orders: Number(orderStats.cancelled_orders),
        total_sales: Number(orderStats.total_sales),
      },
    });
  })
);

router.get(
  '/sales',
  asyncHandler(async (req, res) => {
    const period = req.query.period || 'monthly';
    let query;

    if (period === 'daily') {
      query = `
        SELECT
          DATE_FORMAT(created_at, '%Y-%m-%d') AS bucket,
          COUNT(*) AS order_count,
          ROUND(SUM(total_amount), 2) AS total_sales
        FROM orders
        WHERE status != 'cancelled'
        GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d')
        ORDER BY bucket DESC
        LIMIT 14
      `;
    } else if (period === 'weekly') {
      query = `
        SELECT
          DATE_FORMAT(DATE_SUB(created_at, INTERVAL WEEKDAY(created_at) DAY), '%Y-%m-%d') AS bucket,
          COUNT(*) AS order_count,
          ROUND(SUM(total_amount), 2) AS total_sales
        FROM orders
        WHERE status != 'cancelled'
        GROUP BY bucket
        ORDER BY bucket DESC
        LIMIT 12
      `;
    } else if (period === 'monthly') {
      query = `
        SELECT
          DATE_FORMAT(created_at, '%Y-%m') AS bucket,
          COUNT(*) AS order_count,
          ROUND(SUM(total_amount), 2) AS total_sales
        FROM orders
        WHERE status != 'cancelled'
        GROUP BY bucket
        ORDER BY bucket DESC
        LIMIT 12
      `;
    } else {
      throw new AppError(400, "Invalid period. Use 'daily', 'weekly', or 'monthly'.");
    }

    const [rows] = await pool.query(query);
    const data = rows
      .reverse()
      .map((row) => ({
        bucket: row.bucket,
        order_count: Number(row.order_count),
        total_sales: Number(row.total_sales),
      }));

    res.json({ success: true, period, data });
  })
);

router.get(
  '/monthly-sales',
  asyncHandler(async (_req, res) => {
    const [rows] = await pool.query(
      `SELECT
         DATE_FORMAT(created_at, '%Y-%m') AS month,
         COUNT(*) AS order_count,
         ROUND(SUM(total_amount), 2) AS total_sales
       FROM orders
       WHERE status != 'cancelled'
       GROUP BY DATE_FORMAT(created_at, '%Y-%m')
       ORDER BY month ASC
       LIMIT 12`
    );

    res.json({
      success: true,
      data: rows.map((row) => ({
        month: row.month,
        order_count: Number(row.order_count),
        total_sales: Number(row.total_sales),
      })),
    });
  })
);

module.exports = router;
