import { useCallback, useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, SlidersHorizontal } from 'lucide-react';
import { apiRequest, formatDateTime } from '../api';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/Modal';
import { TransactionTypeBadge } from '../components/StatusBadge';

export function InventoryPage({ notify, onLowStockChange }) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [tab, setTab] = useState('alerts');
  const [alerts, setAlerts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [products, setProducts] = useState([]);
  const [typeFilter, setTypeFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [adjustType, setAdjustType] = useState('stock_in');
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [thresholdItem, setThresholdItem] = useState(null);
  const [thresholdValue, setThresholdValue] = useState('');
  const [thresholdError, setThresholdError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const txQuery = typeFilter ? `?type=${encodeURIComponent(typeFilter)}` : '';
      const [alertRes, txRes, prodRes] = await Promise.all([
        apiRequest('/inventory/alerts'),
        apiRequest(`/inventory/transactions${txQuery}`),
        apiRequest('/products'),
      ]);
      setAlerts(alertRes.data);
      setTransactions(txRes.data);
      setProducts(prodRes.data);
      onLowStockChange?.(alertRes.data.length);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [typeFilter, notify, onLowStockChange]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openModal = (type, defaultProductId = '') => {
    setAdjustType(type);
    setProductId(defaultProductId || (products[0] ? String(products[0].id) : ''));
    setQuantity('');
    setNotes('');
    setFormError('');
    setModalOpen(true);
  };

  const handleAdjust = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const endpoint = adjustType === 'stock_in' ? '/inventory/stock-in' : '/inventory/stock-out';
      const res = await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify({
          product_id: Number(productId),
          quantity: Number(quantity),
          notes: notes.trim() || null,
        }),
      });
      notify(
        `${res.data.name} updated: ${res.data.previous_stock} → ${res.data.new_stock}`,
        'success'
      );
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveThreshold = async (e) => {
    e.preventDefault();
    if (!thresholdItem) return;
    setThresholdError('');
    setSaving(true);
    try {
      const res = await apiRequest(`/products/${thresholdItem.id}/threshold`, {
        method: 'PATCH',
        body: JSON.stringify({ low_stock_threshold: Number(thresholdValue) }),
      });
      notify(
        `Low-stock threshold for "${res.data.name}" updated to ${res.data.low_stock_threshold}.`,
        'success'
      );
      setThresholdItem(null);
      await loadData();
    } catch (err) {
      setThresholdError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="toolbar">
        <div className="tabs" role="tablist" aria-label="Inventory views">
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={tab === 'alerts'}
            onClick={() => setTab('alerts')}
          >
            Low-Stock Alerts ({alerts.length})
          </button>
          <button
            type="button"
            role="tab"
            className="tab-btn"
            aria-selected={tab === 'transactions'}
            onClick={() => setTab('transactions')}
          >
            Transaction History
          </button>
        </div>

        <div className="icon-btn-group">
          <button type="button" className="btn btn-primary" onClick={() => openModal('stock_in')}>
            <ArrowDownLeft size={16} aria-hidden="true" />
            Stock In
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => openModal('stock_out')}>
            <ArrowUpRight size={16} aria-hidden="true" />
            Stock Out
          </button>
        </div>
      </div>

      {tab === 'alerts' ? (
        <section className="card">
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="alerts-table-caption"
            className="table-wrapper"
          >
            <table className="data-table">
              <caption id="alerts-table-caption" className="visually-hidden">
                Products currently at or below their low-stock threshold
              </caption>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Available</th>
                  <th>Threshold</th>
                  <th>Supplier</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="empty-state">
                      Loading alerts…
                    </td>
                  </tr>
                ) : alerts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="empty-state">
                      All active products are healthy and above their threshold.
                    </td>
                  </tr>
                ) : (
                  alerts.map((item) => (
                    <tr key={item.id}>
                      <th scope="row">
                        {item.name}
                        <span className="cell-sub mono">{item.sku}</span>
                      </th>
                      <td data-label="Category">{item.category}</td>
                      <td data-label="Available" className="num">
                        <strong style={{ color: 'var(--danger)' }}>{item.stock_qty}</strong>
                      </td>
                      <td data-label="Threshold" className="num">
                        {item.low_stock_threshold}
                      </td>
                      <td data-label="Supplier">
                        {item.supplier_name || '—'}
                        {item.supplier_phone ? (
                          <span className="cell-sub">{item.supplier_phone}</span>
                        ) : null}
                      </td>
                      <td data-label="Action">
                        <div className="icon-btn-group">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => openModal('stock_in', String(item.id))}
                          >
                            Restock
                          </button>
                          {isAdmin ? (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => {
                                setThresholdItem(item);
                                setThresholdValue(String(item.low_stock_threshold));
                                setThresholdError('');
                              }}
                              title="Change low-stock threshold"
                            >
                              <SlidersHorizontal size={13} aria-hidden="true" />
                              Min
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
      ) : (
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Stock Ledger</h2>
            <select
              aria-label="Filter transactions by type"
              className="select"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="">All types</option>
              <option value="stock_in">Stock In</option>
              <option value="stock_out">Stock Out</option>
              <option value="order_deduct">Order Deduct</option>
              <option value="order_cancel">Order Cancel</option>
            </select>
          </div>
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="tx-table-caption"
            className="table-wrapper"
          >
            <table className="data-table">
              <caption id="tx-table-caption" className="visually-hidden">
                Immutable history of all stock movements
              </caption>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Type</th>
                  <th>Change</th>
                  <th>Notes</th>
                  <th>Recorded By</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="empty-state">
                      Loading transactions…
                    </td>
                  </tr>
                ) : transactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="empty-state">
                      No stock transactions recorded yet.
                    </td>
                  </tr>
                ) : (
                  transactions.map((tx) => (
                    <tr key={tx.id}>
                      <th scope="row">
                        {tx.product_name}
                        <span className="cell-sub mono">{tx.sku}</span>
                      </th>
                      <td data-label="Type">
                        <TransactionTypeBadge type={tx.type} />
                      </td>
                      <td
                        data-label="Change"
                        className="num"
                        style={{
                          fontWeight: 700,
                          color: tx.quantity_change > 0 ? 'var(--success)' : 'var(--danger)',
                        }}
                      >
                        {tx.quantity_change > 0 ? `+${tx.quantity_change}` : tx.quantity_change}
                      </td>
                      <td data-label="Notes">{tx.notes || '—'}</td>
                      <td data-label="Recorded By">{tx.created_by_name || 'System'}</td>
                      <td data-label="Timestamp">{formatDateTime(tx.created_at)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={adjustType === 'stock_in' ? 'Record Stock In' : 'Record Stock Out'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="inv-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save Movement'}
            </button>
          </>
        }
      >
        <form id="inv-form" className="form-stack" onSubmit={handleAdjust}>
          {formError ? (
            <div className="form-error" role="alert">
              {formError}
            </div>
          ) : null}

          <div className="field">
            <label htmlFor="inv-product">Product</label>
            <select
              id="inv-product"
              className="select"
              required
              autoFocus
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
            >
              <option value="">Select product…</option>
              {products.map((prod) => (
                <option key={prod.id} value={prod.id}>
                  {prod.name} ({prod.stock_qty} in stock)
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="inv-qty">Quantity</label>
            <input
              id="inv-qty"
              type="number"
              min="1"
              step="1"
              className="input"
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="inv-notes">Notes (optional)</label>
            <input
              id="inv-notes"
              className="input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                adjustType === 'stock_in'
                  ? 'e.g. Received from Apex Electronics'
                  : 'e.g. Damaged unit adjustment'
              }
            />
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(thresholdItem)}
        onClose={() => setThresholdItem(null)}
        title={`Low-Stock Threshold — ${thresholdItem?.name || ''}`}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setThresholdItem(null)}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="inv-threshold-form"
              className="btn btn-primary"
              disabled={saving}
            >
              {saving ? 'Saving…' : 'Update Threshold'}
            </button>
          </>
        }
      >
        <form id="inv-threshold-form" className="form-stack" onSubmit={handleSaveThreshold}>
          {thresholdError ? (
            <div className="form-error" role="alert">
              {thresholdError}
            </div>
          ) : null}
          <p className="field-hint">
            Current stock: <strong className="num">{thresholdItem?.stock_qty}</strong> units. An
            alert stays open while stock is at or below this threshold.
          </p>
          <div className="field">
            <label htmlFor="inv-th-value">Low-stock threshold</label>
            <input
              id="inv-th-value"
              type="number"
              min="0"
              step="1"
              className="input"
              required
              autoFocus
              value={thresholdValue}
              onChange={(e) => setThresholdValue(e.target.value)}
            />
          </div>
        </form>
      </Modal>
    </>
  );
}
