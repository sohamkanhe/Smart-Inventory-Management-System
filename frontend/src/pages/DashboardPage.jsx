import { useCallback, useEffect, useState } from 'react';
import {
  Package,
  ShoppingCart,
  Clock,
  IndianRupee,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { apiRequest, formatCurrency, formatSalesBucketLabel } from '../api';

const PERIODS = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
];

export function DashboardPage({ onNavigate, onLowStockChange, notify }) {
  const [summary, setSummary] = useState(null);
  const [period, setPeriod] = useState('monthly');
  const [salesSeries, setSalesSeries] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [chartLoading, setChartLoading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sumRes, salesRes, alertRes] = await Promise.all([
        apiRequest('/analytics/summary'),
        apiRequest(`/analytics/sales?period=${period}`),
        apiRequest('/inventory/alerts'),
      ]);
      setSummary(sumRes.data);
      setSalesSeries(salesRes.data);
      setAlerts(alertRes.data);
      onLowStockChange?.(alertRes.data.length);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [notify, onLowStockChange, period]);

  const handlePeriodChange = async (nextPeriod) => {
    if (nextPeriod === period) return;
    setPeriod(nextPeriod);
    setChartLoading(true);
    try {
      const res = await apiRequest(`/analytics/sales?period=${nextPeriod}`);
      setSalesSeries(res.data);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setChartLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [loadData]);

  const maxSales = Math.max(...salesSeries.map((m) => m.total_sales), 1);
  const chartTitle =
    period === 'daily'
      ? 'Daily Sales'
      : period === 'weekly'
        ? 'Weekly Sales'
        : 'Monthly Sales';

  return (
    <>
      <div className="toolbar">
        <div>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Overview of active products, customer orders, revenue, and stock health.
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={loadData} disabled={loading}>
          <RefreshCw size={14} aria-hidden="true" />
          Refresh
        </button>
      </div>

      <section className="kpi-grid" aria-label="Key performance metrics">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Total Products</span>
            <span className="kpi-icon" aria-hidden="true">
              <Package size={17} />
            </span>
          </div>
          <div className="kpi-value num">{loading ? '—' : summary?.total_products ?? 0}</div>
          <div className="kpi-meta num">
            {loading ? '' : `${summary?.total_units_in_stock ?? 0} total units in stock`}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Total Orders</span>
            <span className="kpi-icon info" aria-hidden="true">
              <ShoppingCart size={17} />
            </span>
          </div>
          <div className="kpi-value num">{loading ? '—' : summary?.total_orders ?? 0}</div>
          <div className="kpi-meta num">
            {loading ? '' : `${summary?.delivered_orders ?? 0} delivered · ${summary?.cancelled_orders ?? 0} cancelled`}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Pending Orders</span>
            <span className="kpi-icon warn" aria-hidden="true">
              <Clock size={17} />
            </span>
          </div>
          <div className="kpi-value num">{loading ? '—' : summary?.pending_orders ?? 0}</div>
          <div className="kpi-meta num">
            {loading ? '' : `${summary?.confirmed_orders ?? 0} confirmed`}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Total Sales</span>
            <span className="kpi-icon" aria-hidden="true">
              <IndianRupee size={17} />
            </span>
          </div>
          <div className="kpi-value num">{loading ? '—' : formatCurrency(summary?.total_sales ?? 0)}</div>
          <div className="kpi-meta">Excludes cancelled orders</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Low-Stock Alerts</span>
            <span className="kpi-icon danger" aria-hidden="true">
              <AlertTriangle size={17} />
            </span>
          </div>
          <div className="kpi-value num">{loading ? '—' : summary?.low_stock_count ?? 0}</div>
          <div className="kpi-meta">At or below threshold</div>
        </div>
      </section>

      <div className="dashboard-split">
        <section className="card" aria-labelledby="sales-chart-heading">
          <div className="card-header">
            <div>
              <h2 id="sales-chart-heading" className="card-title">
                {chartTitle}
              </h2>
              <span className="cell-sub">Non-cancelled orders</span>
            </div>
            <div className="segmented" role="group" aria-label="Sales chart timeframe">
              {PERIODS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className="segmented-btn"
                  aria-pressed={period === opt.id}
                  onClick={() => handlePeriodChange(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <div className="card-body">
            {chartLoading ? (
              <div className="empty-state">Loading {period} sales…</div>
            ) : salesSeries.length === 0 ? (
              <div className="empty-state">No sales recorded yet.</div>
            ) : (
              <div className="chart-wrap">
                <div className="chart-bars" role="img" aria-label={`Bar chart of ${period} sales revenue`}>
                  {salesSeries.map((row) => {
                    const heightPct = Math.max((row.total_sales / maxSales) * 100, 6);
                    return (
                      <div key={row.bucket} className="bar-col">
                        <span className="bar-value num">{`₹${Math.round(row.total_sales / 100) / 10}k`}</span>
                        <div
                          className="bar-fill"
                          style={{ height: `${heightPct}%` }}
                          title={`${formatSalesBucketLabel(row.bucket, period)}: ${formatCurrency(row.total_sales)} (${row.order_count} orders)`}
                        />
                      </div>
                    );
                  })}
                </div>
                <div className="bar-labels">
                  {salesSeries.map((row) => (
                    <div key={row.bucket}>
                      <div className="bar-month">{formatSalesBucketLabel(row.bucket, period)}</div>
                      <div className="bar-orders num">{row.order_count} ord</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="card" aria-labelledby="low-stock-heading">
          <div className="card-header">
            <h2 id="low-stock-heading" className="card-title">
              Low-Stock Watchlist
            </h2>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigate('inventory')}
            >
              Manage Stock
            </button>
          </div>
          <div className="card-body">
            {alerts.length === 0 ? (
              <div className="empty-state">All products are above their low-stock threshold.</div>
            ) : (
              <div className="alert-list">
                {alerts.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    className={`alert-item ${item.stock_qty <= Math.floor(item.low_stock_threshold / 2) ? 'critical' : ''}`}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{item.name}</div>
                      <div className="cell-sub mono">{item.sku}</div>
                    </div>
                    <div style={{ textAlign: 'end' }}>
                      <div className="num" style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                        {item.stock_qty} / {item.low_stock_threshold}
                      </div>
                      <div className="cell-sub">Stock / Min</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
