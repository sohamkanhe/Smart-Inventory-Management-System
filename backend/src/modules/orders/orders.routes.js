const express = require('express');
const asyncHandler = require('../../utils/asyncHandler');
const validate = require('../../middleware/validate');
const { authenticate } = require('../../middleware/auth');
const AppError = require('../../utils/appError');
const {
  createOrderSchema,
  updateStatusSchema,
  listOrdersQuerySchema,
} = require('./orders.schema');
const ordersService = require('./orders.service');

const router = express.Router();

router.use(authenticate);

function parseId(raw) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, 'Invalid order ID.');
  }
  return id;
}

router.post(
  '/',
  validate(createOrderSchema),
  asyncHandler(async (req, res) => {
    const order = await ordersService.createOrder(req.body, req.user.id);
    res.status(201).json({ success: true, data: order });
  })
);

router.get(
  '/',
  validate(listOrdersQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const orders = await ordersService.listOrders(req.validatedQuery);
    res.json({ success: true, data: orders });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const order = await ordersService.getOrderById(parseId(req.params.id));
    res.json({ success: true, data: order });
  })
);

router.patch(
  '/:id/status',
  validate(updateStatusSchema),
  asyncHandler(async (req, res) => {
    const order = await ordersService.updateOrderStatus(parseId(req.params.id), req.body.status);
    res.json({ success: true, data: order });
  })
);

router.post(
  '/:id/cancel',
  asyncHandler(async (req, res) => {
    const order = await ordersService.cancelOrder(parseId(req.params.id), req.user.id);
    res.json({ success: true, data: order });
  })
);

module.exports = router;
