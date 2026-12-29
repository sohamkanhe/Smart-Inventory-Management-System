const { z } = require('zod');

const createProductSchema = z.object({
  sku: z.string().trim().min(2, 'SKU is required').max(60),
  name: z.string().trim().min(2, 'Product name is required').max(150),
  category: z.string().trim().min(2, 'Category is required').max(80),
  price: z.coerce.number().min(0, 'Price must be non-negative'),
  stock_qty: z.coerce.number().int().min(0, 'Initial stock must be 0 or more').default(0),
  low_stock_threshold: z.coerce.number().int().min(0, 'Threshold must be 0 or more').default(10),
  supplier_id: z.coerce.number().int().positive().optional().nullable(),
});

const updateProductSchema = z
  .object({
    sku: z.string().trim().min(2).max(60).optional(),
    name: z.string().trim().min(2).max(150).optional(),
    category: z.string().trim().min(2).max(80).optional(),
    price: z.coerce.number().min(0).optional(),
    low_stock_threshold: z.coerce.number().int().min(0).optional(),
    supplier_id: z.coerce.number().int().positive().nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update',
  });

const listProductsQuerySchema = z.object({
  search: z.string().trim().optional(),
  category: z.string().trim().optional(),
  lowStock: z.enum(['true', 'false']).optional(),
});

const updateThresholdSchema = z.object({
  low_stock_threshold: z.coerce.number().int().min(0, 'Threshold must be 0 or more'),
});

module.exports = {
  createProductSchema,
  updateProductSchema,
  updateThresholdSchema,
  listProductsQuerySchema,
};
