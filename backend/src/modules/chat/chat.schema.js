const { z } = require('zod');

const askSchema = z.object({
  question: z
    .string()
    .trim()
    .min(3, 'Please enter a question (at least 3 characters).')
    .max(500, 'Question is too long (max 500 characters).'),
});

module.exports = {
  askSchema,
};
