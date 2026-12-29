import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { apiRequest, formatDateTime } from '../api';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/Modal';

export function SuppliersPage({ notify }) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/suppliers');
      setSuppliers(res.data);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadSuppliers();
  }, [loadSuppliers]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      await apiRequest('/suppliers', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim() || null,
          email: email.trim() || null,
        }),
      });
      notify('Supplier added.', 'success');
      setModalOpen(false);
      setName('');
      setPhone('');
      setEmail('');
      await loadSuppliers();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="toolbar">
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
          Manage supplier contacts linked to your active products.
        </p>
        {isAdmin ? (
          <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
            <Plus size={16} aria-hidden="true" />
            Add Supplier
          </button>
        ) : null}
      </div>

      <section className="card">
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="suppliers-table-caption"
          className="table-wrapper"
        >
          <table className="data-table">
            <caption id="suppliers-table-caption" className="visually-hidden">
              Supplier directory with contact info and linked product count
            </caption>
            <thead>
              <tr>
                <th>Supplier</th>
                <th>Phone</th>
                <th>Email</th>
                <th>Linked Products</th>
                <th>Added</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="empty-state">
                    Loading suppliers…
                  </td>
                </tr>
              ) : suppliers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="empty-state">
                    No suppliers added yet.
                  </td>
                </tr>
              ) : (
                suppliers.map((sup) => (
                  <tr key={sup.id}>
                    <th scope="row">{sup.name}</th>
                    <td data-label="Phone">{sup.phone || '—'}</td>
                    <td data-label="Email">{sup.email || '—'}</td>
                    <td data-label="Linked Products" className="num">
                      {sup.product_count}
                    </td>
                    <td data-label="Added">{formatDateTime(sup.created_at)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Supplier"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="supplier-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Create Supplier'}
            </button>
          </>
        }
      >
        <form id="supplier-form" className="form-stack" onSubmit={handleSubmit}>
          {formError ? (
            <div className="form-error" role="alert">
              {formError}
            </div>
          ) : null}

          <div className="field">
            <label htmlFor="s-name">Supplier name</label>
            <input
              id="s-name"
              className="input"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Metro Hardware Wholesale"
            />
          </div>

          <div className="field">
            <label htmlFor="s-phone">Phone number</label>
            <input
              id="s-phone"
              type="tel"
              autoComplete="tel"
              className="input"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98200 00000"
            />
          </div>

          <div className="field">
            <label htmlFor="s-email">Email</label>
            <input
              id="s-email"
              type="email"
              autoComplete="email"
              autoCorrect="off"
              spellCheck="false"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="orders@supplier.example"
            />
          </div>
        </form>
      </Modal>
    </>
  );
}
