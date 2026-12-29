const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'SmartStock Inventory & Order Management API',
    version: '1.0.0',
    description:
      'REST API for managing products, suppliers, inventory movements, low-stock alerts, transactional customer orders, and sales analytics. Built with Node.js, Express, and MySQL.',
  },
  servers: [{ url: 'http://localhost:5000', description: 'Local Development Server' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  security: [{ bearerAuth: [] }],
  tags: [
    { name: 'Health' },
    { name: 'Auth' },
    { name: 'Products' },
    { name: 'Suppliers' },
    { name: 'Inventory' },
    { name: 'Orders' },
    { name: 'Analytics' },
    { name: 'AI Chat' },
  ],
  paths: {
    '/api/health': {
      get: {
        tags: ['Health'],
        security: [],
        summary: 'Check API and MySQL database connectivity',
        responses: { 200: { description: 'Service healthy' } },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        security: [],
        summary: 'Login and obtain a JWT token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', example: 'admin@smartstock.local' },
                  password: { type: 'string', example: 'Admin@123' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'JWT token and user profile' }, 401: { description: 'Invalid credentials' } },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Get authenticated user profile',
        responses: { 200: { description: 'Current user' }, 401: { description: 'Unauthorized' } },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Create a staff or admin account (Admin only)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string', example: 'Priya Patel' },
                  email: { type: 'string', example: 'priya@smartstock.local' },
                  password: { type: 'string', example: 'Staff@1234' },
                  role: { type: 'string', enum: ['admin', 'staff'], default: 'staff' },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'User created' }, 403: { description: 'Admin role required' } },
      },
    },
    '/api/auth/users': {
      get: {
        tags: ['Auth'],
        summary: 'List all users (Admin only)',
        responses: { 200: { description: 'List of users' } },
      },
    },
    '/api/products': {
      get: {
        tags: ['Products'],
        summary: 'List active products with optional search, category, and lowStock filters',
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'lowStock', in: 'query', schema: { type: 'string', enum: ['true', 'false'] } },
        ],
        responses: { 200: { description: 'List of products' } },
      },
      post: {
        tags: ['Products'],
        summary: 'Create a new product (Admin only)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['sku', 'name', 'category', 'price'],
                properties: {
                  sku: { type: 'string', example: 'USB-C-HUB-01' },
                  name: { type: 'string', example: 'USB-C 7-in-1 Hub' },
                  category: { type: 'string', example: 'Accessories' },
                  price: { type: 'number', example: 1499 },
                  stock_qty: { type: 'integer', example: 50 },
                  low_stock_threshold: { type: 'integer', example: 10 },
                  supplier_id: { type: 'integer', nullable: true, example: 1 },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Product created' } },
      },
    },
    '/api/products/{id}': {
      get: {
        tags: ['Products'],
        summary: 'Get a single product by ID',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Product details' }, 404: { description: 'Not found' } },
      },
      put: {
        tags: ['Products'],
        summary: 'Update product metadata (Admin only)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Product updated' } },
      },
      delete: {
        tags: ['Products'],
        summary: 'Soft-delete a product (Admin only)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Product soft-deleted' } },
      },
    },
    '/api/products/{id}/threshold': {
      patch: {
        tags: ['Products'],
        summary: 'Update a product low-stock threshold (Admin only)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['low_stock_threshold'],
                properties: { low_stock_threshold: { type: 'integer', example: 15 } },
              },
            },
          },
        },
        responses: { 200: { description: 'Threshold updated' } },
      },
    },
    '/api/suppliers': {
      get: {
        tags: ['Suppliers'],
        summary: 'List all suppliers with active product counts',
        responses: { 200: { description: 'Suppliers list' } },
      },
      post: {
        tags: ['Suppliers'],
        summary: 'Create a supplier (Admin only)',
        responses: { 201: { description: 'Supplier created' } },
      },
    },
    '/api/inventory/stock-in': {
      post: {
        tags: ['Inventory'],
        summary: 'Add stock for a product and log transaction',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['product_id', 'quantity'],
                properties: {
                  product_id: { type: 'integer', example: 1 },
                  quantity: { type: 'integer', example: 25 },
                  notes: { type: 'string', example: 'Restock shipment #104' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Stock updated' } },
      },
    },
    '/api/inventory/stock-out': {
      post: {
        tags: ['Inventory'],
        summary: 'Deduct stock for a product (blocks negative stock)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['product_id', 'quantity'],
                properties: {
                  product_id: { type: 'integer', example: 1 },
                  quantity: { type: 'integer', example: 5 },
                  notes: { type: 'string', example: 'Damaged units written off' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Stock deducted' }, 409: { description: 'Insufficient stock' } },
      },
    },
    '/api/inventory/transactions': {
      get: {
        tags: ['Inventory'],
        summary: 'List inventory transaction history',
        parameters: [
          { name: 'productId', in: 'query', schema: { type: 'integer' } },
          {
            name: 'type',
            in: 'query',
            schema: { type: 'string', enum: ['stock_in', 'stock_out', 'order_deduct', 'order_cancel'] },
          },
        ],
        responses: { 200: { description: 'Transaction history' } },
      },
    },
    '/api/inventory/alerts': {
      get: {
        tags: ['Inventory'],
        summary: 'Get products currently at or below their low-stock threshold',
        responses: { 200: { description: 'Low-stock alerts' } },
      },
    },
    '/api/orders': {
      get: {
        tags: ['Orders'],
        summary: 'List orders with optional status and search filters',
        parameters: [
          {
            name: 'status',
            in: 'query',
            schema: { type: 'string', enum: ['pending', 'confirmed', 'delivered', 'cancelled'] },
          },
          { name: 'search', in: 'query', schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'Orders list' } },
      },
      post: {
        tags: ['Orders'],
        summary: 'Create a multi-item order inside a MySQL transaction (locks rows & deducts stock)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['customer_name', 'items'],
                properties: {
                  customer_name: { type: 'string', example: 'Aarav Sharma' },
                  items: {
                    type: 'array',
                    items: {
                      type: 'object',
                      required: ['product_id', 'quantity'],
                      properties: {
                        product_id: { type: 'integer', example: 1 },
                        quantity: { type: 'integer', example: 2 },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Order created' }, 409: { description: 'Insufficient stock' } },
      },
    },
    '/api/orders/{id}': {
      get: {
        tags: ['Orders'],
        summary: 'Get order details with line items',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Order details' }, 404: { description: 'Not found' } },
      },
    },
    '/api/orders/{id}/status': {
      patch: {
        tags: ['Orders'],
        summary: 'Advance order status (pending -> confirmed -> delivered)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status'],
                properties: { status: { type: 'string', enum: ['confirmed', 'delivered'] } },
              },
            },
          },
        },
        responses: { 200: { description: 'Order updated' }, 409: { description: 'Invalid transition' } },
      },
    },
    '/api/orders/{id}/cancel': {
      post: {
        tags: ['Orders'],
        summary: 'Cancel an order and restore stock atomically',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Order cancelled and stock restored' }, 409: { description: 'Cannot cancel' } },
      },
    },
    '/api/analytics/summary': {
      get: {
        tags: ['Analytics'],
        summary: 'Dashboard KPI summary',
        responses: { 200: { description: 'Summary counts and sales total' } },
      },
    },
    '/api/analytics/sales': {
      get: {
        tags: ['Analytics'],
        summary: 'Sales chart series grouped by daily, weekly, or monthly period',
        parameters: [
          {
            name: 'period',
            in: 'query',
            schema: { type: 'string', enum: ['daily', 'weekly', 'monthly'], default: 'monthly' },
          },
        ],
        responses: { 200: { description: 'Sales series for the selected period' } },
      },
    },
    '/api/analytics/monthly-sales': {
      get: {
        tags: ['Analytics'],
        summary: 'Monthly non-cancelled order count and revenue',
        responses: { 200: { description: 'Monthly sales series' } },
      },
    },
    '/api/chat/history': {
      get: {
        tags: ['AI Chat'],
        summary: 'Get the authenticated user own AI chat history (isolated per user)',
        responses: { 200: { description: 'Chat messages belonging only to the logged-in user' } },
      },
      delete: {
        tags: ['AI Chat'],
        summary: 'Clear the authenticated user own AI chat history',
        responses: { 200: { description: 'User chat history cleared' } },
      },
    },
    '/api/chat/ask': {
      post: {
        tags: ['AI Chat'],
        summary: 'Convert a plain-English question into a safe read-only SQL query via Gemini, run it on MySQL, and save the reply to the user own chat history',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['question'],
                properties: {
                  question: { type: 'string', example: 'Which products are currently low on stock?' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Generated SQL, preview rows, and natural-language answer' },
          400: { description: 'Rejected by validation or SQL safety guardrails' },
          503: { description: 'GEMINI_API_KEY not configured' },
        },
      },
    },
  },
};

module.exports = openApiSpec;
