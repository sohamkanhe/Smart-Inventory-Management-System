const express = require('express');
const asyncHandler = require('../../utils/asyncHandler');
const validate = require('../../middleware/validate');
const { authenticate } = require('../../middleware/auth');
const { stockAdjustmentSchema, listTransactionsQuerySchema } = require('./inventory.schema');
const inventoryService = require('./inventory.service');

const router = express.Router();

router.use(authenticate);

router.post(
  '/stock-in',
  validate(stockAdjustmentSchema),
  asyncHandler(async (req, res) => {
    const data = await inventoryService.adjustStock({
      productId: req.body.product_id,
      quantity: req.body.quantity,
      type: 'stock_in',
      notes: req.body.notes,
      userId: req.user.id,
    });
    res.json({ success: true, data });
  })
);

router.post(
  '/stock-out',
  validate(stockAdjustmentSchema),
  asyncHandler(async (req, res) => {
    const data = await inventoryService.adjustStock({
      productId: req.body.product_id,
      quantity: req.body.quantity,
      type: 'stock_out',
      notes: req.body.notes,
      userId: req.user.id,
    });
    res.json({ success: true, data });
  })
);

router.get(
  '/transactions',
  validate(listTransactionsQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const rows = await inventoryService.listTransactions(req.validatedQuery);
    res.json({ success: true, data: rows });
  })
);

router.get(
  '/alerts',
  asyncHandler(async (_req, res) => {
    const alerts = await inventoryService.getLowStockAlerts();
    res.json({ success: true, data: alerts });
  })
);

module.exports = router;
