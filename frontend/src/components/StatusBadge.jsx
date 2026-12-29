import { CheckCircle2, Clock, Truck, XCircle, AlertTriangle } from 'lucide-react';

const ORDER_STATUS_META = {
  pending: { className: 'badge badge-warn', icon: Clock, label: 'Pending' },
  confirmed: { className: 'badge badge-info', icon: CheckCircle2, label: 'Confirmed' },
  delivered: { className: 'badge badge-success', icon: Truck, label: 'Delivered' },
  cancelled: { className: 'badge badge-neutral', icon: XCircle, label: 'Cancelled' },
};

export function OrderStatusBadge({ status }) {
  const meta = ORDER_STATUS_META[status] || ORDER_STATUS_META.pending;
  const Icon = meta.icon;
  return (
    <span className={meta.className}>
      <Icon size={12} aria-hidden="true" />
      {meta.label}
    </span>
  );
}

export function StockBadge({ stockQty, threshold }) {
  if (stockQty <= threshold) {
    return (
      <span className="badge badge-danger">
        <AlertTriangle size={12} aria-hidden="true" />
        Low Stock
      </span>
    );
  }
  return <span className="badge badge-success">In Stock</span>;
}

export function TransactionTypeBadge({ type }) {
  const meta = {
    stock_in: { cls: 'badge-success', label: 'Stock In' },
    stock_out: { cls: 'badge-warn', label: 'Stock Out' },
    order_deduct: { cls: 'badge-info', label: 'Order Deduct' },
    order_cancel: { cls: 'badge-neutral', label: 'Order Cancel' },
  }[type] || { cls: 'badge-neutral', label: type };

  return <span className={`badge ${meta.cls}`}>{meta.label}</span>;
}
