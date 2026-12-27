import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../api/axios';

const STATUS_META = {
  pending: { label: 'Pending', next: 'preparing', nextLabel: 'Start preparing' },
  preparing: { label: 'Preparing', next: 'ready', nextLabel: 'Mark ready' },
  ready: { label: 'Ready', next: 'served', nextLabel: 'Mark served' },
  served: { label: 'Served', next: null, nextLabel: '' },
  paid: { label: 'Paid', next: null, nextLabel: '' },
  cancelled: { label: 'Cancelled', next: null, nextLabel: '' },
};

const ACTIVE_STATUSES = ['pending', 'preparing', 'ready', 'served'];
const PAYMENT_METHODS = ['Cash', 'Card', 'UPI'];

const FILTERS = [
  { value: 'active', label: 'Active' },
  { value: 'pending', label: 'Pending' },
  { value: 'preparing', label: 'Preparing' },
  { value: 'ready', label: 'Ready' },
  { value: 'served', label: 'Served' },
  { value: 'paid', label: 'Paid' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'all', label: 'All' },
];

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

const formatTime = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
};

const getErrorMessage = (err, fallback) => {
  if (err.response?.data?.message) return err.response.data.message;
  if (err.code === 'ERR_NETWORK' || !err.response) {
    return 'Cannot reach the café server. Please make sure it is running and try again.';
  }
  return fallback;
};

const getEmptyMessage = (filter) => {
  if (filter === 'active') {
    return 'No active orders right now. New customer orders will appear here automatically.';
  }
  if (filter === 'all') {
    return 'No orders yet. Once orders start coming in, they will show up here.';
  }
  const label = STATUS_META[filter]?.label.toLowerCase() || filter;
  return `No ${label} orders right now.`;
};

const OrderCard = ({
  order,
  busy,
  payMethod,
  onPayMethodChange,
  onAdvance,
  onCancel,
  onCheckout,
  error,
}) => {
  const meta = STATUS_META[order.status] || STATUS_META.pending;
  const isActive = ACTIVE_STATUSES.includes(order.status);
  const isServed = order.status === 'served';
  const sourceLabel = order.orderSource === 'customer' ? 'Customer' : 'Staff';
  const placedBy =
    order.orderSource === 'customer'
      ? order.customerName || 'Customer'
      : order.createByName || 'Staff';

  return (
    <article className={`order-card${isActive ? '' : ' order-card--closed'}`}>
      <header className="order-card__head">
        <p className="order-card__meta">
          Table {order.tableNumber} · {sourceLabel} · {placedBy} · {formatTime(order.createdAt)}
        </p>
        <span className={`status-badge status-badge--${order.status}`}>{meta.label}</span>
      </header>

      <ul className="order-card__items">
        {(order.items || []).map((item, index) => (
          <li key={`${item.name}-${index}`}>
            <span className="order-card__item-name">
              <span className="order-card__qty">{item.quantity}×</span>
              {item.name}
              {item.notes && <em className="order-card__item-note"> — {item.notes}</em>}
            </span>
            <span className="order-card__item-total">
              {currency.format(item.price * item.quantity)}
            </span>
          </li>
        ))}
      </ul>

      {order.notes && (
        <p className="order-card__notes">
          <strong>Note:</strong> {order.notes}
        </p>
      )}

      <div className="order-card__totals">
        <span>Subtotal {currency.format(order.subtotal || 0)}</span>
        <span>Tax {currency.format(order.tax || 0)}</span>
        <strong>Total {currency.format(order.total || 0)}</strong>
      </div>

      {error && (
        <p className="form-error" role="alert">{error}</p>
      )}

      {isActive && (
        <div className="order-card__actions">
          {isServed ? (
            <div className="pay-row">
              <select
                className="field__input field__select pay-row__select"
                value={payMethod}
                onChange={(e) => onPayMethodChange(e.target.value)}
                disabled={busy}
                aria-label={`Payment method for table ${order.tableNumber}`}
              >
                {PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={() => onCheckout(order)}
                disabled={busy}
              >
                {busy ? 'Saving…' : `Mark paid · ${currency.format(order.total || 0)}`}
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => onAdvance(order, meta.next)}
              disabled={busy}
            >
              {busy ? 'Updating…' : meta.nextLabel}
            </button>
          )}
          <button
            type="button"
            className="btn btn--ghost btn--sm order-card__cancel"
            onClick={() => onCancel(order)}
            disabled={busy}
          >
            Cancel order
          </button>
        </div>
      )}

      {order.status === 'paid' && (
        <p className="order-card__paid">
          Paid{order.paymentMethod ? ` via ${order.paymentMethod}` : ''}
          {order.paidAt ? ` at ${formatTime(order.paidAt)}` : ''}
        </p>
      )}

      {order.status === 'cancelled' && (
        <p className="order-card__cancelled">This order was cancelled.</p>
      )}
    </article>
  );
};

const Orders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState('active');
  const [busyId, setBusyId] = useState(null);
  const [actionErrors, setActionErrors] = useState({});
  const [payMethods, setPayMethods] = useState({});
  const [lastUpdated, setLastUpdated] = useState(null);

  // mode: 'initial' | 'manual' | 'poll'
  const fetchOrders = useCallback(async (mode = 'initial') => {
    if (mode === 'manual') setRefreshing(true);
    try {
      const { data } = await api.get('/order');
      setOrders(Array.isArray(data) ? data : data.orders || []);
      setLoadError('');
      setLastUpdated(new Date());
    } catch (err) {
      if (mode !== 'poll') {
        setLoadError(getErrorMessage(err, 'Could not load orders.'));
      }
    } finally {
      if (mode !== 'poll') {
        setLoading(false);
        if (mode === 'manual') setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchOrders('initial');
    const id = setInterval(() => fetchOrders('poll'), 15000);
    return () => clearInterval(id);
  }, [fetchOrders]);

  const counts = useMemo(() => {
    const result = { active: 0, all: orders.length };
    orders.forEach((order) => {
      result[order.status] = (result[order.status] || 0) + 1;
      if (ACTIVE_STATUSES.includes(order.status)) result.active += 1;
    });
    return result;
  }, [orders]);

  const visibleOrders = useMemo(() => {
    if (filter === 'all') return orders;
    if (filter === 'active') return orders.filter((o) => ACTIVE_STATUSES.includes(o.status));
    return orders.filter((o) => o.status === filter);
  }, [orders, filter]);

  const runAction = async (orderId, action) => {
    setBusyId(orderId);
    setActionErrors((prev) => ({ ...prev, [orderId]: '' }));
    try {
      const updated = await action();
      if (updated?._id) {
        setOrders((prev) =>
          prev.map((order) => (order._id === updated._id ? { ...order, ...updated } : order))
        );
      }
    } catch (err) {
      setActionErrors((prev) => ({
        ...prev,
        [orderId]: getErrorMessage(err, 'Could not update the order. Please try again.'),
      }));
    } finally {
      setBusyId(null);
    }
  };

  const handleAdvance = (order, nextStatus) =>
    runAction(order._id, async () => {
      const { data } = await api.patch(`/order/${order._id}/status`, { status: nextStatus });
      return data.order || data;
    });

  const handleCancel = (order) => {
    const confirmed = window.confirm(
      `Cancel this order for Table ${order.tableNumber}? This cannot be undone.`
    );
    if (!confirmed) return;
    runAction(order._id, async () => {
      const { data } = await api.patch(`/order/${order._id}/status`, { status: 'cancelled' });
      return data.order || data;
    });
  };

  const handleCheckout = (order) =>
    runAction(order._id, async () => {
      const { data } = await api.post(`/order/${order._id}/checkout`, {
        paymentMethod: payMethods[order._id] || 'Cash',
      });
      return data.order || data;
    });

  return (
    <section className="orders-page">
      <header className="orders-header">
        <div>
          <p className="dashboard__eyebrow">Mefil Café · Live orders</p>
          <h1 className="dashboard__title">Orders</h1>
          <p className="dashboard__subtitle">
            Track incoming orders and move them from the kitchen to the table.
          </p>
        </div>
        <div className="orders-header__actions">
          <span className="orders-updated">
            {lastUpdated ? `Updated ${formatTime(lastUpdated)} · ` : ''}Auto-refresh every 15s
          </span>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => fetchOrders('manual')}
            disabled={refreshing || loading}
          >
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </header>

      <div className="chips" role="group" aria-label="Filter orders by status">
        {FILTERS.map((option) => (
          <button
            key={option.value}
            type="button"
            className={`chip${filter === option.value ? ' chip--active' : ''}`}
            aria-pressed={filter === option.value}
            onClick={() => setFilter(option.value)}
          >
            {option.label}
            <span className="chip__count">{counts[option.value] || 0}</span>
          </button>
        ))}
      </div>

      {loadError && orders.length > 0 && (
        <p className="form-error" role="alert">{loadError}</p>
      )}

      {loading ? (
        <div className="page-loader">Loading orders…</div>
      ) : loadError && orders.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state__icon" aria-hidden="true">⚠️</span>
          <h2>Could not load orders</h2>
          <p>{loadError}</p>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            onClick={() => fetchOrders('manual')}
            disabled={refreshing}
          >
            {refreshing ? 'Retrying…' : 'Try again'}
          </button>
        </div>
      ) : visibleOrders.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state__icon" aria-hidden="true">🧾</span>
          <h2>Nothing here right now</h2>
          <p>{getEmptyMessage(filter)}</p>
        </div>
      ) : (
        <div className="orders-grid">
          {visibleOrders.map((order) => (
            <OrderCard
              key={order._id}
              order={order}
              busy={busyId === order._id}
              payMethod={payMethods[order._id] || 'Cash'}
              onPayMethodChange={(method) =>
                setPayMethods((prev) => ({ ...prev, [order._id]: method }))
              }
              onAdvance={handleAdvance}
              onCancel={handleCancel}
              onCheckout={handleCheckout}
              error={actionErrors[order._id] || ''}
            />
          ))}
        </div>
      )}
    </section>
  );
};

export default Orders;
