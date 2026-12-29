import { useCallback, useState } from 'react';
import { useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { ToastContainer } from './components/Toast';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { ProductsPage } from './pages/ProductsPage';
import { OrdersPage } from './pages/OrdersPage';
import { InventoryPage } from './pages/InventoryPage';
import { SuppliersPage } from './pages/SuppliersPage';
import { StaffPage } from './pages/StaffPage';
import { ChatPage } from './pages/ChatPage';

export default function App() {
  const { user, loading } = useAuth();
  const [activePage, setActivePage] = useState('dashboard');
  const [lowStockCount, setLowStockCount] = useState(0);
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (message, type = 'info') => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => dismissToast(id), 4000);
    },
    [dismissToast]
  );

  if (loading) {
    return (
      <main className="login-page">
        <p style={{ color: 'var(--text-muted)' }}>Loading SmartStock…</p>
      </main>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  const pageContent = () => {
    switch (activePage) {
      case 'products':
        return <ProductsPage notify={notify} onLowStockChange={setLowStockCount} />;
      case 'orders':
        return <OrdersPage notify={notify} onLowStockChange={setLowStockCount} />;
      case 'inventory':
        return <InventoryPage notify={notify} onLowStockChange={setLowStockCount} />;
      case 'suppliers':
        return <SuppliersPage notify={notify} />;
      case 'chat':
        return <ChatPage notify={notify} />;
      case 'staff':
        return user.role === 'admin' ? (
          <StaffPage notify={notify} />
        ) : (
          <DashboardPage
            onNavigate={setActivePage}
            onLowStockChange={setLowStockCount}
            notify={notify}
          />
        );
      default:
        return (
          <DashboardPage
            onNavigate={setActivePage}
            onLowStockChange={setLowStockCount}
            notify={notify}
          />
        );
    }
  };

  return (
    <Layout activePage={activePage} onNavigate={setActivePage} lowStockCount={lowStockCount}>
      {pageContent()}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </Layout>
  );
}
