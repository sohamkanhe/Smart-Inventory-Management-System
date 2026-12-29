const { z } = require('zod');

const createSupplierSchema = z.object({
  name: z.string().trim().min(2, 'Supplier name is required').max(150),
  phone: z.string().trim().max(40).optional().nullable(),
  email: z.string().trim().email('Enter a valid email').max(150).optional().or(z.literal('')).nullable(),
});

module.exports = {
  createSupplierSchema,
};
