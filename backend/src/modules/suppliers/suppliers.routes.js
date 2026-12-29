const express = require('express');
const { pool } = require('../../config/db');
const asyncHandler = require('../../utils/asyncHandler');
const validate = require('../../middleware/validate');
const { authenticate, requireRole } = require('../../middleware/auth');
const { createSupplierSchema } = require('./suppliers.schema');

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const [rows] = await pool.query(
      `SELECT
         s.id,
         s.name,
         s.phone,
         s.email,
         s.created_at,
         COUNT(CASE WHEN p.is_active = 1 THEN 1 END) AS product_count
       FROM suppliers s
       LEFT JOIN products p ON p.supplier_id = s.id
       GROUP BY s.id
       ORDER BY s.name ASC`
    );
    res.json({ success: true, data: rows });
  })
);

router.post(
  '/',
  requireRole('admin'),
  validate(createSupplierSchema),
  asyncHandler(async (req, res) => {
    const { name, phone, email } = req.body;
    const normalizedEmail = email && email.length > 0 ? email.toLowerCase() : null;
    const normalizedPhone = phone && phone.length > 0 ? phone : null;

    const [result] = await pool.query(
      'INSERT INTO suppliers (name, phone, email) VALUES (?, ?, ?)',
      [name, normalizedPhone, normalizedEmail]
    );

    const [rows] = await pool.query(
      'SELECT id, name, phone, email, created_at, 0 AS product_count FROM suppliers WHERE id = ?',
      [result.insertId]
    );

    res.status(201).json({ success: true, data: rows[0] });
  })
);

module.exports = router;
