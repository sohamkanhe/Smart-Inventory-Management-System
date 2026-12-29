import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Search, Trash2, Eye, Check, Truck, XCircle } from 'lucide-react';
import { apiRequest, formatCurrency, formatDateTime } from '../api';
import { Modal } from '../components/Modal';
import { OrderStatusBadge } from '../components/StatusBadge';

export function OrdersPage({ notify, onLowStockChange }) {
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [lines, setLines] = useState([{ product_id: '', quantity: '1' }]);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [selectedOrder, setSelectedOrder] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set('status', statusFilter);
      if (search.trim()) params.set('search', search.trim());
      const qs = params.toString();

      const [ordRes, prodRes, alertRes] = await Promise.all([
        apiRequest(`/orders${qs ? `?${qs}` : ''}`),
        apiRequest('/products'),
        apiRequest('/inventory/alerts'),
      ]);
      setOrders(ordRes.data);
      setProducts(prodRes.data);
      onLowStockChange?.(alertRes.data.length);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, notify, onLowStockChange]);

  useEffect(() => {
    const timer = setTimeout(loadData, 180);
    return () => clearTimeout(timer);
  }, [loadData]);

  const productMap = useMemo(
    () => new Map(products.map((p) => [String(p.id), p])),
    [products]
  );

  const estimatedTotal = useMemo(
    () =>
      lines.reduce((sum, line) => {
        const prod = productMap.get(line.product_id);
        const qty = Number(line.quantity || 0);
        return sum + (prod && qty > 0 ? prod.price * qty : 0);
      }, 0),
    [lines, productMap]
  );

  const openCreateOrder = () => {
    setCustomerName('');
    setLines([{ product_id: products[0] ? String(products[0].id) : '', quantity: '1' }]);
    setFormError('');
    setCreateOpen(true);
  };

  const handleCreateOrder = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const payload = {
        customer_name: customerName.trim(),
        items: lines.map((line) => ({
          product_id: Number(line.product_id),
          quantity: Number(line.quantity),
        })),
      };
      const res = await apiRequest('/orders', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const alertCount = res.data.low_stock_alerts?.length || 0;
      notify(
        alertCount > 0
          ? `Order ${res.data.order_number} created (${alertCount} low-stock alert${alertCount > 1 ? 's' : ''} triggered).`
          : `Order ${res.data.order_number} created.`,
        'success'
      );
      setCreateOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const openOrderDetail = async (id) => {
    try {
      const res = await apiRequest(`/orders/${id}`);
      setSelectedOrder(res.data);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleStatusChange = async (orderId, status) => {
    try {
      const res = await apiRequest(`/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      notify(`Order ${res.data.order_number} marked as ${status}.`, 'success');
      if (selectedOrder?.id === orderId) {
        setSelectedOrder(res.data);
      }
      await loadData();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleCancelOrder = async (orderId) => {
    try {
      const res = await apiRequest(`/orders/${orderId}/cancel`, { method: 'POST' });
      notify(`Order ${res.data.order_number} cancelled and stock restored.`, 'success');
      if (selectedOrder?.id === orderId) {
        setSelectedOrder(res.data);
      }
      await loadData();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const updateLine = (idx, field, value) => {
    setLines((prev) => prev.map((line, i) => (i === idx ? { ...line, [field]: value } : line)));
  };

  return (
    <>
      <div className="toolbar">
        <search>
          <div className="filter-group">
            <div className="search-input-wrap">
              <Search size={16} aria-hidden="true" />
              <label htmlFor="order-search" className="visually-hidden">
                Search orders
              </label>
              <input
                id="order-search"
                type="search"
                className="input"
                placeholder="Search order # or customer…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoCorrect="off"
                spellCheck="false"
              />
            </div>

            <label htmlFor="order-status-filter" className="visually-hidden">
              Filter by status
            </label>
            <select
              id="order-status-filter"
              className="select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="confirmed">Confirmed</option>
              <option value="delivered">Delivered</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </search>

        <button
          type="button"
          className="btn btn-primary"
          onClick={openCreateOrder}
          disabled={products.length === 0}
        >
          <Plus size={16} aria-hidden="true" />
          New Order
        </button>
      </div>

      <section className="card">
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="orders-table-caption"
          className="table-wrapper"
        >
          <table className="data-table">
            <caption id="orders-table-caption" className="visually-hidden">
              Customer orders with status, units, total amount, and lifecycle actions
            </caption>
            <thead>
              <tr>
                <th>Order #</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Total</th>
                <th>Status</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="empty-state">
                    Loading orders…
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="empty-state">
                    No orders match your filter.
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr key={order.id}>
                    <th scope="row" className="mono">
                      {order.order_number}
                    </th>
                    <td data-label="Customer">
                      {order.customer_name}
                      <span className="cell-sub">by {order.created_by_name || '—'}</span>
                    </td>
                    <td data-label="Items" className="num">
                      {order.item_count} line{order.item_count === 1 ? '' : 's'} · {order.total_units} pcs
                    </td>
                    <td data-label="Total" className="num">
                      <strong>{formatCurrency(order.total_amount)}</strong>
                    </td>
                    <td data-label="Status">
                      <OrderStatusBadge status={order.status} />
                    </td>
                    <td data-label="Created">{formatDateTime(order.created_at)}</td>
                    <td data-label="Actions">
                      <div className="icon-btn-group">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => openOrderDetail(order.id)}
                          aria-label={`View ${order.order_number}`}
                        >
                          <Eye size={13} aria-hidden="true" />
                        </button>
                        {order.status === 'pending' ? (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleStatusChange(order.id, 'confirmed')}
                          >
                            <Check size={13} aria-hidden="true" />
                            Confirm
                          </button>
                        ) : null}
                        {order.status === 'confirmed' ? (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleStatusChange(order.id, 'delivered')}
                          >
                            <Truck size={13} aria-hidden="true" />
                            Deliver
                          </button>
                        ) : null}
                        {order.status === 'pending' || order.status === 'confirmed' ? (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleCancelOrder(order.id)}
                            aria-label={`Cancel ${order.order_number}`}
                          >
                            <XCircle size={13} aria-hidden="true" />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Customer Order"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="order-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Placing order…' : 'Place Order'}
            </button>
          </>
        }
      >
        <form id="order-form" className="form-stack" onSubmit={handleCreateOrder}>
          {formError ? (
            <div className="form-error" role="alert">
              {formError}
            </div>
          ) : null}

          <div className="field">
            <label htmlFor="o-customer">Customer name</label>
            <input
              id="o-customer"
              className="input"
              required
              autoFocus
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g. Rohan Enterprises"
            />
          </div>

          <div className="order-lines">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>Order items</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  setLines((prev) => [
                    ...prev,
                    { product_id: products[0] ? String(products[0].id) : '', quantity: '1' },
                  ])
                }
              >
                <Plus size={13} aria-hidden="true" />
                Add line
              </button>
            </div>

            {lines.map((line, idx) => (
              <div key={idx} className="order-line-row">
                <select
                  aria-label={`Product for line ${idx + 1}`}
                  className="select"
                  required
                  value={line.product_id}
                  onChange={(e) => updateLine(idx, 'product_id', e.target.value)}
                >
                  <option value="">Select product…</option>
                  {products.map((prod) => (
                    <option key={prod.id} value={prod.id}>
                      {prod.name} ({prod.stock_qty} avail · {formatCurrency(prod.price)})
                    </option>
                  ))}
                </select>
                <input
                  aria-label={`Quantity for line ${idx + 1}`}
                  type="number"
                  min="1"
                  step="1"
                  className="input num"
                  required
                  value={line.quantity}
                  onChange={(e) => updateLine(idx, 'quantity', e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={lines.length === 1}
                  aria-label={`Remove line ${idx + 1}`}
                  onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>

          <div className="order-summary-bar">
            <span>Estimated Total</span>
            <span className="num">{formatCurrency(estimatedTotal)}</span>
          </div>
          <p className="field-hint">
            Stock is validated and deducted atomically inside a MySQL transaction.
          </p>
        </form>
      </Modal>

      <Modal
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={`Order ${selectedOrder?.order_number || ''}`}
        footer={
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setSelectedOrder(null)}
          >
            Close
          </button>
        }
      >
        {selectedOrder ? (
          <div className="form-stack">
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <div style={{ fontWeight: 600 }}>{selectedOrder.customer_name}</div>
                <div className="cell-sub">{formatDateTime(selectedOrder.created_at)}</div>
              </div>
              <OrderStatusBadge status={selectedOrder.status} />
            </div>

            <div className="table-wrapper" tabIndex={0} role="region" aria-label="Order line items">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Qty</th>
                    <th>Unit Price</th>
                    <th>Line Total</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedOrder.items?.map((item) => (
                    <tr key={item.id}>
                      <th scope="row">
                        {item.product_name}
                        <span className="cell-sub mono">{item.sku}</span>
                      </th>
                      <td data-label="Qty" className="num">
                        {item.quantity}
                      </td>
                      <td data-label="Unit Price" className="num">
                        {formatCurrency(item.unit_price)}
                      </td>
                      <td data-label="Line Total" className="num">
                        <strong>{formatCurrency(item.line_total)}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="order-summary-bar">
              <span>Order Total</span>
              <span className="num">{formatCurrency(selectedOrder.total_amount)}</span>
            </div>
          </div>
        ) : null}
      </Modal>
    </>
  );
}
