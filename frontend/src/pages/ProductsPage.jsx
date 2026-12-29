import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2, ArrowUpDown, SlidersHorizontal } from 'lucide-react';
import { apiRequest, formatCurrency } from '../api';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/Modal';
import { StockBadge } from '../components/StatusBadge';

const EMPTY_FORM = {
  sku: '',
  name: '',
  category: '',
  price: '',
  stock_qty: '0',
  low_stock_threshold: '10',
  supplier_id: '',
};

export function ProductsPage({ notify, onLowStockChange }) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [products, setProducts] = useState([]);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [viewTab, setViewTab] = useState('all'); // 'all' | 'low'

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [stockModalProduct, setStockModalProduct] = useState(null);
  const [stockAction, setStockAction] = useState('stock_in');
  const [stockQty, setStockQty] = useState('');
  const [stockNotes, setStockNotes] = useState('');
  const [stockError, setStockError] = useState('');

  const [thresholdProduct, setThresholdProduct] = useState(null);
  const [thresholdValue, setThresholdValue] = useState('');
  const [thresholdError, setThresholdError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (categoryFilter) params.set('category', categoryFilter);
      if (viewTab === 'low') params.set('lowStock', 'true');
      const query = params.toString();
      const [prodRes, supRes, alertRes] = await Promise.all([
        apiRequest(`/products${query ? `?${query}` : ''}`),
        apiRequest('/suppliers'),
        apiRequest('/inventory/alerts'),
      ]);
      setProducts(prodRes.data);
      setSuppliers(supRes.data);
      setLowStockCount(alertRes.data.length);
      onLowStockChange?.(alertRes.data.length);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, viewTab, notify, onLowStockChange]);

  useEffect(() => {
    const timer = setTimeout(loadProducts, 180);
    return () => clearTimeout(timer);
  }, [loadProducts]);

  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category))).sort(),
    [products]
  );

  const openCreateModal = () => {
    setEditingProduct(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setProductModalOpen(true);
  };

  const openEditModal = (product) => {
    setEditingProduct(product);
    setForm({
      sku: product.sku,
      name: product.name,
      category: product.category,
      price: String(product.price),
      stock_qty: String(product.stock_qty),
      low_stock_threshold: String(product.low_stock_threshold),
      supplier_id: product.supplier_id ? String(product.supplier_id) : '',
    });
    setFormError('');
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const payload = {
        sku: form.sku.trim(),
        name: form.name.trim(),
        category: form.category.trim(),
        price: Number(form.price),
        low_stock_threshold: Number(form.low_stock_threshold),
        supplier_id: form.supplier_id ? Number(form.supplier_id) : null,
      };
      if (!editingProduct) {
        payload.stock_qty = Number(form.stock_qty || 0);
        await apiRequest('/products', { method: 'POST', body: JSON.stringify(payload) });
        notify('Product added.', 'success');
      } else {
        await apiRequest(`/products/${editingProduct.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        notify('Product updated.', 'success');
      }
      setProductModalOpen(false);
      await loadProducts();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveThreshold = async (e) => {
    e.preventDefault();
    if (!thresholdProduct) return;
    setThresholdError('');
    setSaving(true);
    try {
      const res = await apiRequest(`/products/${thresholdProduct.id}/threshold`, {
        method: 'PATCH',
        body: JSON.stringify({ low_stock_threshold: Number(thresholdValue) }),
      });
      notify(
        `Low-stock threshold for "${res.data.name}" updated to ${res.data.low_stock_threshold}.`,
        'success'
      );
      setThresholdProduct(null);
      await loadProducts();
    } catch (err) {
      setThresholdError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await apiRequest(`/products/${deleteTarget.id}`, { method: 'DELETE' });
      notify(`Archived "${deleteTarget.name}".`, 'success');
      setDeleteTarget(null);
      await loadProducts();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStockAdjust = async (e) => {
    e.preventDefault();
    if (!stockModalProduct) return;
    setStockError('');
    setSaving(true);
    try {
      const endpoint = stockAction === 'stock_in' ? '/inventory/stock-in' : '/inventory/stock-out';
      const res = await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify({
          product_id: stockModalProduct.id,
          quantity: Number(stockQty),
          notes: stockNotes.trim() || null,
        }),
      });
      notify(
        `${stockModalProduct.name} stock updated: ${res.data.previous_stock} → ${res.data.new_stock}`,
        'success'
      );
      setStockModalProduct(null);
      setStockQty('');
      setStockNotes('');
      await loadProducts();
    } catch (err) {
      setStockError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="tabs" role="tablist" aria-label="Product views">
        <button
          type="button"
          role="tab"
          className="tab-btn"
          aria-selected={viewTab === 'all'}
          onClick={() => setViewTab('all')}
        >
          All Products
        </button>
        <button
          type="button"
          role="tab"
          className="tab-btn"
          aria-selected={viewTab === 'low'}
          onClick={() => setViewTab('low')}
        >
          Low Stock ({lowStockCount})
        </button>
      </div>

      <div className="toolbar">
        <search>
          <div className="filter-group">
            <div className="search-input-wrap">
              <Search size={16} aria-hidden="true" />
              <label htmlFor="prod-search" className="visually-hidden">
                Search products by name or SKU
              </label>
              <input
                id="prod-search"
                type="search"
                className="input"
                placeholder="Search name or SKU…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoCorrect="off"
                spellCheck="false"
              />
            </div>

            <label htmlFor="prod-cat-filter" className="visually-hidden">
              Filter by category
            </label>
            <select
              id="prod-cat-filter"
              className="select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="">All categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </search>

        {isAdmin ? (
          <button type="button" className="btn btn-primary" onClick={openCreateModal}>
            <Plus size={16} aria-hidden="true" />
            Add Product
          </button>
        ) : null}
      </div>

      <section className="card">
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="products-table-caption"
          className="table-wrapper"
        >
          <table className="data-table">
            <caption id="products-table-caption" className="visually-hidden">
              Product catalog with SKU, price, stock levels, supplier, and actions
            </caption>
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Status</th>
                <th>Supplier</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="empty-state">
                    Loading products…
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={7} className="empty-state">
                    {viewTab === 'low'
                      ? 'No low-stock products match your filter.'
                      : 'No matching products found.'}
                  </td>
                </tr>
              ) : (
                products.map((product) => (
                  <tr key={product.id}>
                    <th scope="row">
                      {product.name}
                      <span className="cell-sub mono">{product.sku}</span>
                    </th>
                    <td data-label="Category">{product.category}</td>
                    <td data-label="Price" className="num">
                      {formatCurrency(product.price)}
                    </td>
                    <td data-label="Stock" className="num">
                      <strong>{product.stock_qty}</strong>
                      <span className="cell-sub">Min: {product.low_stock_threshold}</span>
                    </td>
                    <td data-label="Status">
                      <StockBadge
                        stockQty={product.stock_qty}
                        threshold={product.low_stock_threshold}
                      />
                    </td>
                    <td data-label="Supplier">{product.supplier_name || '—'}</td>
                    <td data-label="Actions">
                      <div className="icon-btn-group">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setStockModalProduct(product);
                            setStockAction('stock_in');
                            setStockQty('');
                            setStockNotes('');
                            setStockError('');
                          }}
                        >
                          <ArrowUpDown size={13} aria-hidden="true" />
                          Stock
                        </button>
                        {isAdmin ? (
                          <>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => {
                                setThresholdProduct(product);
                                setThresholdValue(String(product.low_stock_threshold));
                                setThresholdError('');
                              }}
                              aria-label={`Change low-stock threshold for ${product.name}`}
                              title="Change low-stock threshold"
                            >
                              <SlidersHorizontal size={13} aria-hidden="true" />
                              Min
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => openEditModal(product)}
                              aria-label={`Edit ${product.name}`}
                            >
                              <Pencil size={13} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => setDeleteTarget(product)}
                              aria-label={`Delete ${product.name}`}
                            >
                              <Trash2 size={13} aria-hidden="true" />
                            </button>
                          </>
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
        open={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        title={editingProduct ? 'Edit Product' : 'Add Product'}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setProductModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" form="product-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : editingProduct ? 'Save Changes' : 'Create Product'}
            </button>
          </>
        }
      >
        <form id="product-form" className="form-stack" onSubmit={handleSaveProduct}>
          {formError ? (
            <div className="form-error" role="alert">
              {formError}
            </div>
          ) : null}
          <div className="form-grid">
            <div className="field">
              <label htmlFor="p-sku">SKU</label>
              <input
                id="p-sku"
                className="input mono"
                required
                autoFocus
                autoCorrect="off"
                spellCheck="false"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                placeholder="EL-KB-102"
              />
            </div>
            <div className="field">
              <label htmlFor="p-category">Category</label>
              <input
                id="p-category"
                className="input"
                required
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                placeholder="Electronics"
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="p-name">Product name</label>
            <input
              id="p-name"
              className="input"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Wireless Mechanical Keyboard"
            />
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="p-price">Unit price (INR)</label>
              <input
                id="p-price"
                type="number"
                min="0"
                step="0.01"
                className="input"
                required
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="p-threshold">Low-stock threshold</label>
              <input
                id="p-threshold"
                type="number"
                min="0"
                step="1"
                className="input"
                required
                value={form.low_stock_threshold}
                onChange={(e) => setForm({ ...form, low_stock_threshold: e.target.value })}
              />
            </div>
          </div>

          <div className="form-grid">
            {!editingProduct ? (
              <div className="field">
                <label htmlFor="p-stock">Opening stock</label>
                <input
                  id="p-stock"
                  type="number"
                  min="0"
                  step="1"
                  className="input"
                  required
                  value={form.stock_qty}
                  onChange={(e) => setForm({ ...form, stock_qty: e.target.value })}
                />
              </div>
            ) : null}

            <div className="field">
              <label htmlFor="p-supplier">Supplier</label>
              <select
                id="p-supplier"
                className="select"
                value={form.supplier_id}
                onChange={(e) => setForm({ ...form, supplier_id: e.target.value })}
              >
                <option value="">No supplier</option>
                {suppliers.map((sup) => (
                  <option key={sup.id} value={sup.id}>
                    {sup.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(thresholdProduct)}
        onClose={() => setThresholdProduct(null)}
        title={`Low-Stock Threshold — ${thresholdProduct?.name || ''}`}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setThresholdProduct(null)}
            >
              Cancel
            </button>
            <button type="submit" form="threshold-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Update Threshold'}
            </button>
          </>
        }
      >
        <form id="threshold-form" className="form-stack" onSubmit={handleSaveThreshold}>
          {thresholdError ? (
            <div className="form-error" role="alert">
              {thresholdError}
            </div>
          ) : null}
          <p className="field-hint">
            Current stock: <strong className="num">{thresholdProduct?.stock_qty}</strong> units.
            An alert triggers whenever stock is at or below this threshold.
          </p>
          <div className="field">
            <label htmlFor="th-value">Low-stock threshold</label>
            <input
              id="th-value"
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

      <Modal
        open={Boolean(stockModalProduct)}
        onClose={() => setStockModalProduct(null)}
        title={`Adjust Stock — ${stockModalProduct?.name || ''}`}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setStockModalProduct(null)}
            >
              Cancel
            </button>
            <button type="submit" form="stock-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Updating…' : 'Apply Adjustment'}
            </button>
          </>
        }
      >
        <form id="stock-form" className="form-stack" onSubmit={handleStockAdjust}>
          {stockError ? (
            <div className="form-error" role="alert">
              {stockError}
            </div>
          ) : null}
          <p className="field-hint">
            Current stock: <strong className="num">{stockModalProduct?.stock_qty}</strong> units
            (threshold: {stockModalProduct?.low_stock_threshold})
          </p>

          <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'flex', gap: '1.25rem' }}>
            <legend className="visually-hidden">Adjustment type</legend>
            <label className="checkbox-inline">
              <input
                type="radio"
                name="stockAction"
                checked={stockAction === 'stock_in'}
                onChange={() => setStockAction('stock_in')}
              />
              Stock In (add)
            </label>
            <label className="checkbox-inline">
              <input
                type="radio"
                name="stockAction"
                checked={stockAction === 'stock_out'}
                onChange={() => setStockAction('stock_out')}
              />
              Stock Out (deduct)
            </label>
          </fieldset>

          <div className="field">
            <label htmlFor="adj-qty">Quantity</label>
            <input
              id="adj-qty"
              type="number"
              min="1"
              step="1"
              className="input"
              required
              autoFocus
              value={stockQty}
              onChange={(e) => setStockQty(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="adj-notes">Notes (optional)</label>
            <input
              id="adj-notes"
              className="input"
              value={stockNotes}
              onChange={(e) => setStockNotes(e.target.value)}
              placeholder="e.g. Supplier delivery batch #42"
            />
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Archive this product?"
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              autoFocus
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={saving}
              onClick={handleConfirmDelete}
            >
              {saving ? 'Archiving…' : 'Archive Product'}
            </button>
          </>
        }
      >
        <p style={{ fontSize: '0.92rem', color: 'var(--text-muted)' }}>
          <strong>{deleteTarget?.name}</strong> ({deleteTarget?.sku}) will be soft-deleted so past
          order history stays intact.
        </p>
      </Modal>
    </>
  );
}
