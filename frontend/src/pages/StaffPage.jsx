import { useCallback, useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { apiRequest, formatDateTime } from '../api';
import { Modal } from '../components/Modal';

export function StaffPage({ notify }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('staff');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/auth/users');
      setUsers(res.data);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      await apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          role,
        }),
      });
      notify(`Created ${role} account for ${name.trim()}.`, 'success');
      setModalOpen(false);
      setName('');
      setEmail('');
      setPassword('');
      setRole('staff');
      await loadUsers();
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
          Admin-only view for managing staff and admin access.
        </p>
        <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
          <UserPlus size={16} aria-hidden="true" />
          Add Staff Account
        </button>
      </div>

      <section className="card">
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="users-table-caption"
          className="table-wrapper"
        >
          <table className="data-table">
            <caption id="users-table-caption" className="visually-hidden">
              Registered admin and staff accounts
            </caption>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4} className="empty-state">
                    Loading accounts…
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id}>
                    <th scope="row">{u.name}</th>
                    <td data-label="Email">{u.email}</td>
                    <td data-label="Role">
                      <span className={`badge ${u.role === 'admin' ? 'badge-info' : 'badge-neutral'}`}>
                        {u.role}
                      </span>
                    </td>
                    <td data-label="Created">{formatDateTime(u.created_at)}</td>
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
        title="Create Staff Account"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="staff-form" className="btn btn-primary" disabled={saving}>
              {saving ? 'Creating…' : 'Create Account'}
            </button>
          </>
        }
      >
        <form id="staff-form" className="form-stack" onSubmit={handleSubmit}>
          {formError ? (
            <div className="form-error" role="alert">
              {formError}
            </div>
          ) : null}

          <div className="field">
            <label htmlFor="u-name">Full name</label>
            <input
              id="u-name"
              className="input"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="u-email">Email</label>
            <input
              id="u-email"
              type="email"
              autoComplete="email"
              autoCorrect="off"
              spellCheck="false"
              className="input"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="u-password">Temporary password</label>
            <input
              id="u-password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              className="input"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <span className="field-hint">At least 8 characters.</span>
          </div>

          <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'flex', gap: '1.25rem' }}>
            <legend className="visually-hidden">Role</legend>
            <label className="checkbox-inline">
              <input
                type="radio"
                name="role"
                checked={role === 'staff'}
                onChange={() => setRole('staff')}
              />
              Staff
            </label>
            <label className="checkbox-inline">
              <input
                type="radio"
                name="role"
                checked={role === 'admin'}
                onChange={() => setRole('admin')}
              />
              Admin
            </label>
          </fieldset>
        </form>
      </Modal>
    </>
  );
}
