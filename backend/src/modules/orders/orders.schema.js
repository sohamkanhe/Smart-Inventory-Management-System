const { z } = require('zod');

const createOrderSchema = z.object({
  customer_name: z.string().trim().min(2, 'Customer name is required').max(150),
  items: z
    .array(
      z.object({
        product_id: z.coerce.number().int().positive('Select a valid product'),
        quantity: z.coerce.number().int().positive('Quantity must be at least 1'),
      })
    )
    .min(1, 'Order must contain at least one item'),
});

const updateStatusSchema = z.object({
  status: z.enum(['confirmed', 'delivered']),
});

const listOrdersQuerySchema = z.object({
  status: z.enum(['pending', 'confirmed', 'delivered', 'cancelled']).optional(),
  search: z.string().trim().optional(),
});

module.exports = {
  createOrderSchema,
  updateStatusSchema,
  listOrdersQuerySchema,
};
