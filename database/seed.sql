-- SmartStock Demo Seed Data (local development only)
-- Demo Admin: admin@smartstock.local / Admin@123
-- Demo Staff: staff@smartstock.local / Staff@123

USE smartstock_db;

INSERT IGNORE INTO users (id, name, email, password_hash, role) VALUES
  (1, 'Aarav Mehta', 'admin@smartstock.local', '$2b$10$Hnwv.m37fHIO5OAV9ZNaAOBDWTUaFMiluAnoXxd761CpQYBugUefy', 'admin'),
  (2, 'Diya Nair', 'staff@smartstock.local', '$2b$10$ETllef79pOTN.oMk3OQ3O.yyYjGA31jjY8znrUNrBvU/dTfloKPqy', 'staff');

INSERT IGNORE INTO suppliers (id, name, phone, email) VALUES
  (1, 'Apex Electronics Supply', '+91 98200 11223', 'orders@apexelectronics.example'),
  (2, 'Deccan Office Goods', '+91 98450 44556', 'sales@deccanoffice.example'),
  (3, 'Vanguard Packaging Co', '+91 97650 77889', 'hello@vanguardpack.example');

INSERT IGNORE INTO products (id, sku, name, category, price, stock_qty, low_stock_threshold, supplier_id, is_active) VALUES
  (1, 'EL-KB-101', 'Mechanical Wireless Keyboard', 'Electronics', 2499.00, 42, 10, 1, 1),
  (2, 'EL-MS-204', 'Ergonomic Bluetooth Mouse', 'Electronics', 1199.00, 6, 12, 1, 1),
  (3, 'EL-HB-309', 'USB-C 7-in-1 Hub', 'Accessories', 1599.00, 28, 10, 1, 1),
  (4, 'EL-WC-412', 'Full HD Webcam Pro', 'Electronics', 3299.00, 4, 8, 1, 1),
  (5, 'OF-NB-501', 'Hardcover Grid Notebook (A5)', 'Stationery', 349.00, 110, 25, 2, 1),
  (6, 'OF-PN-508', 'Gel Pen Pack (12 pcs)', 'Stationery', 220.00, 14, 20, 2, 1),
  (7, 'PK-BX-601', 'Corrugated Shipping Box (Medium)', 'Packaging', 45.00, 240, 50, 3, 1),
  (8, 'PK-TP-605', 'Heavy Duty Packing Tape (6 rolls)', 'Packaging', 480.00, 7, 10, 3, 1);

INSERT IGNORE INTO orders (id, order_number, customer_name, status, total_amount, created_by, created_at) VALUES
  (1, 'ORD-20260714-A102', 'Kiran Traders', 'delivered', 12495.00, 1, '2026-07-14 10:20:00'),
  (2, 'ORD-20260809-B214', 'Nova Retail Hub', 'delivered', 9194.00, 2, '2026-08-09 14:35:00'),
  (3, 'ORD-20260921-C309', 'Pulse Co-Working', 'delivered', 16590.00, 1, '2026-09-21 11:10:00'),
  (4, 'ORD-20261018-D418', 'Brightline Studios', 'delivered', 14392.00, 2, '2026-10-18 16:45:00'),
  (5, 'ORD-20261112-E527', 'Sahyadri Mart', 'delivered', 19788.00, 1, '2026-11-12 09:50:00'),
  (6, 'ORD-20261205-F631', 'Verma Office Needs', 'confirmed', 7595.00, 2, '2026-12-05 13:15:00'),
  (7, 'ORD-20261224-G742', 'Orion Tech Park', 'pending', 8496.00, 2, '2026-12-24 17:05:00'),
  (8, 'ORD-20261227-H855', 'City Print Works', 'pending', 3120.00, 1, '2026-12-27 12:00:00'),
  (9, 'ORD-20261220-J901', 'Zenith Logistics', 'cancelled', 4500.00, 2, '2026-12-20 15:25:00');

INSERT IGNORE INTO order_items (id, order_id, product_id, quantity, unit_price) VALUES
  (1, 1, 1, 5, 2499.00),
  (2, 2, 2, 4, 1199.00),
  (3, 2, 3, 2, 1599.00),
  (4, 2, 5, 2, 349.00),
  (5, 3, 4, 4, 3299.00),
  (6, 3, 5, 6, 349.00),
  (7, 3, 6, 6, 220.00),
  (8, 4, 3, 6, 1599.00),
  (9, 4, 2, 4, 1199.00),
  (10, 5, 1, 6, 2499.00),
  (11, 5, 3, 3, 1599.00),
  (12, 6, 1, 2, 2499.00),
  (13, 6, 2, 1, 1199.00),
  (14, 6, 5, 4, 349.00),
  (15, 7, 4, 2, 3299.00),
  (16, 7, 8, 3, 480.00),
  (17, 7, 6, 2, 220.00),
  (18, 8, 7, 40, 45.00),
  (19, 8, 6, 6, 220.00),
  (20, 9, 7, 100, 45.00);

INSERT IGNORE INTO inventory_transactions (id, product_id, type, quantity_change, notes, created_by, created_at) VALUES
  (1, 1, 'stock_in', 55, 'Opening stock batch', 1, '2026-07-01 09:00:00'),
  (2, 2, 'stock_in', 15, 'Opening stock batch', 1, '2026-07-01 09:05:00'),
  (3, 3, 'stock_in', 39, 'Opening stock batch', 1, '2026-07-01 09:10:00'),
  (4, 4, 'stock_in', 10, 'Opening stock batch', 1, '2026-07-01 09:15:00'),
  (5, 5, 'stock_in', 122, 'Opening stock batch', 1, '2026-07-01 09:20:00'),
  (6, 6, 'stock_in', 28, 'Opening stock batch', 1, '2026-07-01 09:25:00'),
  (7, 7, 'stock_in', 280, 'Opening stock batch', 1, '2026-07-01 09:30:00'),
  (8, 8, 'stock_in', 10, 'Opening stock batch', 1, '2026-07-01 09:35:00'),
  (9, 1, 'order_deduct', -5, 'Order ORD-20260714-A102', 1, '2026-07-14 10:20:00'),
  (10, 4, 'order_deduct', -4, 'Order ORD-20260921-C309', 1, '2026-09-21 11:10:00'),
  (11, 2, 'order_deduct', -4, 'Order ORD-20261018-D418', 2, '2026-10-18 16:45:00'),
  (12, 1, 'order_deduct', -6, 'Order ORD-20261112-E527', 1, '2026-11-12 09:50:00'),
  (13, 7, 'order_deduct', -100, 'Order ORD-20261220-J901', 2, '2026-12-20 15:25:00'),
  (14, 7, 'order_cancel', 100, 'Cancelled ORD-20261220-J901', 2, '2026-12-20 16:00:00'),
  (15, 4, 'order_deduct', -2, 'Order ORD-20261224-G742', 2, '2026-12-24 17:05:00'),
  (16, 8, 'order_deduct', -3, 'Order ORD-20261224-G742', 2, '2026-12-24 17:05:00'),
  (17, 7, 'order_deduct', -40, 'Order ORD-20261227-H855', 1, '2026-12-27 12:00:00');
