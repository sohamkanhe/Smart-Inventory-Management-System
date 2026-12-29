const express = require('express');
const asyncHandler = require('../../utils/asyncHandler');
const validate = require('../../middleware/validate');
const { authenticate, requireRole } = require('../../middleware/auth');
const AppError = require('../../utils/appError');
const {
  createProductSchema,
  updateProductSchema,
  updateThresholdSchema,
  listProductsQuerySchema,
} = require('./products.schema');
const productsService = require('./products.service');

const router = express.Router();

router.use(authenticate);

function parseId(raw) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, 'Invalid product ID.');
  }
  return id;
}

router.get(
  '/',
  validate(listProductsQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const products = await productsService.listProducts(req.validatedQuery);
    res.json({ success: true, data: products });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const product = await productsService.getProductById(parseId(req.params.id));
    res.json({ success: true, data: product });
  })
);

router.post(
  '/',
  requireRole('admin'),
  validate(createProductSchema),
  asyncHandler(async (req, res) => {
    const product = await productsService.createProduct(req.body, req.user.id);
    res.status(201).json({ success: true, data: product });
  })
);

router.put(
  '/:id',
  requireRole('admin'),
  validate(updateProductSchema),
  asyncHandler(async (req, res) => {
    const product = await productsService.updateProduct(parseId(req.params.id), req.body);
    res.json({ success: true, data: product });
  })
);

router.patch(
  '/:id/threshold',
  requireRole('admin'),
  validate(updateThresholdSchema),
  asyncHandler(async (req, res) => {
    const product = await productsService.updateProduct(parseId(req.params.id), {
      low_stock_threshold: req.body.low_stock_threshold,
    });
    res.json({ success: true, data: product });
  })
);

router.delete(
  '/:id',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const result = await productsService.deleteProduct(parseId(req.params.id));
    res.json({ success: true, data: result });
  })
);

module.exports = router;
