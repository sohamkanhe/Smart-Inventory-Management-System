import { useState } from 'react';
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Boxes,
  Truck,
  Users,
  Sparkles,
  LogOut,
  Menu,
  BookOpen,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'orders', label: 'Orders', icon: ShoppingCart },
  { id: 'inventory', label: 'Inventory', icon: Boxes },
  { id: 'suppliers', label: 'Suppliers', icon: Truck },
  { id: 'chat', label: 'AI Assistant', icon: Sparkles },
  { id: 'staff', label: 'Staff Accounts', icon: Users, adminOnly: true },
];

export function Layout({ activePage, onNavigate, lowStockCount, children }) {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const items = NAV_ITEMS.filter((item) => !item.adminOnly || user?.role === 'admin');
  const current = items.find((item) => item.id === activePage) || items[0];
  const initials = (user?.name || 'U')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleSelect = (id) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  return (
    <div className="app-shell">
      <div
        className={`backdrop-mobile ${mobileOpen ? 'open' : ''}`}
        onClick={() => setMobileOpen(false)}
        aria-hidden="true"
      />

      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`} aria-label="Primary navigation">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <Boxes size={18} />
          </div>
          <div>
            <div className="brand-name">SmartStock</div>
            <div className="brand-sub">Inventory &amp; Orders</div>
          </div>
        </div>

        <nav className="nav-list">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className="nav-btn"
                aria-current={activePage === item.id ? 'page' : undefined}
                onClick={() => handleSelect(item.id)}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{item.label}</span>
                {item.id === 'inventory' && lowStockCount > 0 ? (
                  <span className="nav-badge" aria-label={`${lowStockCount} low stock items`}>
                    {lowStockCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <a
            href="/api/docs"
            target="_blank"
            rel="noreferrer"
            className="nav-btn"
          >
            <BookOpen size={17} aria-hidden="true" />
            <span>API Docs (Swagger)</span>
          </a>

          <div className="user-card">
            <div className="user-avatar" aria-hidden="true">
              {initials}
            </div>
            <div className="user-meta">
              <div className="user-name">{user?.name}</div>
              <div className="user-role">{user?.role}</div>
            </div>
          </div>

          <button type="button" className="btn btn-secondary btn-sm" onClick={logout}>
            <LogOut size={15} aria-hidden="true" />
            Sign out
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileOpen}
            >
              <Menu size={20} />
            </button>
            <div>
              <h1 className="topbar-title">{current.label}</h1>
              <p className="topbar-subtitle">Smart Inventory &amp; Order Management</p>
            </div>
          </div>
          <span className="badge badge-neutral">{user?.role === 'admin' ? 'Admin' : 'Staff'}</span>
        </header>

        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}
