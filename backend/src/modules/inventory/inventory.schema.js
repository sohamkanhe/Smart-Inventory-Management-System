const { z } = require('zod');

const stockAdjustmentSchema = z.object({
  product_id: z.coerce.number().int().positive('Select a valid product'),
  quantity: z.coerce.number().int().positive('Quantity must be greater than 0'),
  notes: z.string().trim().max(255).optional().nullable(),
});

const listTransactionsQuerySchema = z.object({
  productId: z.coerce.number().int().positive().optional(),
  type: z.enum(['stock_in', 'stock_out', 'order_deduct', 'order_cancel']).optional(),
});

module.exports = {
  stockAdjustmentSchema,
  listTransactionsQuerySchema,
};
