import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';

const TAX_RATE = 0.05;
const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});
const round2 = (n) => Math.round(n * 100) / 100;

const TABLE_STATUS_LABELS = {
  available: 'available',
  occupied: 'occupied',
  reserved: 'reserved',
};

const getErrorMessage = (err, fallback) => {
  if (err.response?.data?.message) return err.response.data.message;
  if (err.code === 'ERR_NETWORK' || !err.response) {
    return 'Cannot reach the café server. Please make sure it is running and try again.';
  }
  return fallback;
};

const NewOrder = () => {
  const [tables, setTables] = useState([]);
  const [menu, setMenu] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const [tableId, setTableId] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [cart, setCart] = useState({});
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [placedOrder, setPlacedOrder] = useState(null);

  useEffect(() => {
    let cancelled = false;

    Promise.all([api.get('/tables'), api.get('/menu')])
      .then(([tablesRes, menuRes]) => {
        if (cancelled) return;
        setTables(tablesRes.data.tables || []);
        setMenu(menuRes.data.items || []);
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(getErrorMessage(err, 'Could not load tables and menu.'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const retryLoad = () => {
    setLoadError('');
    setLoading(true);
    setReloadTick((n) => n + 1);
  };

  const categories = useMemo(
    () => ['All', ...new Set(menu.map((item) => item.category))],
    [menu]
  );

  const activeFilter = categories.includes(activeCategory) ? activeCategory : 'All';

  const visibleItems = useMemo(
    () =>
      activeFilter === 'All'
        ? menu
        : menu.filter((item) => item.category === activeFilter),
    [menu, activeFilter]
  );

  const cartLines = useMemo(
    () =>
      Object.entries(cart)
        .map(([id, quantity]) => ({
          item: menu.find((m) => m._id === id),
          quantity,
        }))
        .filter((line) => line.item),
    [cart, menu]
  );

  const itemCount = cartLines.reduce((sum, line) => sum + line.quantity, 0);
  const subtotal = round2(
    cartLines.reduce((sum, line) => sum + line.item.price * line.quantity, 0)
  );
  const tax = round2(subtotal * TAX_RATE);
  const total = round2(subtotal + tax);

  const addItem = (id) =>
    setCart((prev) => ({ ...prev, [id]: (prev[id] || 0) + 1 }));

  const removeItem = (id) =>
    setCart((prev) => {
      const qty = (prev[id] || 0) - 1;
      const next = { ...prev };
      if (qty <= 0) delete next[id];
      else next[id] = qty;
      return next;
    });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');

    if (!tableId) {
      setSubmitError('Please select a table for this order.');
      return;
    }
    if (cartLines.length === 0) {
      setSubmitError('Please add at least one item to the order.');
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await api.post('/order', {
        tableId,
        notes: notes.trim(),
        items: cartLines.map((line) => ({
          menuItemId: line.item._id,
          quantity: line.quantity,
        })),
      });
      setPlacedOrder(data.order || data);
      setCart({});
      setNotes('');
    } catch (err) {
      setSubmitError(getErrorMessage(err, 'Could not place the order. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAnother = () => {
    setPlacedOrder(null);
    setSubmitError('');
    setTableId('');
    setActiveCategory('All');
    api
      .get('/tables')
      .then(({ data }) => setTables(data.tables || []))
      .catch(() => {});
  };

  if (placedOrder) {
    return (
      <section className="order-page">
        <div className="order-success">
          <span className="order-success__icon" aria-hidden="true">✅</span>
          <p className="auth__eyebrow">Mefil Café · Order sent</p>
          <h1>Order placed!</h1>
          <p className="order-success__meta">
            Table <strong>{placedOrder.tableNumber}</strong> · Order placed
          </p>
          <p className="muted">
            The kitchen has received this order. Track and update it from the Orders page.
          </p>

          <ul className="top-list order-success__list">
            {(placedOrder.items || []).map((item, index) => (
              <li key={`${item.name}-${index}`}>
                <span className="top-list__name">
                  {item.quantity} × {item.name}
                </span>
                <span>{currency.format(item.price * item.quantity)}</span>
              </li>
            ))}
          </ul>

          <div className="order-success__totals">
            <div>
              <span>Subtotal</span>
              <span>{currency.format(placedOrder.subtotal || 0)}</span>
            </div>
            <div>
              <span>Tax (5%)</span>
              <span>{currency.format(placedOrder.tax || 0)}</span>
            </div>
            <div className="order-success__grand">
              <span>Total</span>
              <span>{currency.format(placedOrder.total || 0)}</span>
            </div>
          </div>

          <div className="order-success__actions">
            <Link className="btn btn--primary" to="/orders">
              View in Orders
            </Link>
            <button type="button" className="btn btn--ghost" onClick={handleAnother}>
              New order
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="order-page">
      <header className="order-hero">
        <p className="dashboard__eyebrow">Mefil Café · Staff ordering</p>
        <h1 className="order-hero__title">New order</h1>
        <p className="dashboard__subtitle">
          Pick the table, add items and send the order straight to the kitchen.
        </p>
      </header>

      {loadError && (
        <div className="empty-state">
          <span className="empty-state__icon" aria-hidden="true">⚠️</span>
          <h2>Could not load tables and menu</h2>
          <p>{loadError}</p>
          <button type="button" className="btn btn--primary btn--sm" onClick={retryLoad}>
            Try again
          </button>
        </div>
      )}

      {loading ? (
        <div className="page-loader">Loading tables and menu…</div>
      ) : !loadError && (
        <div className="order-layout">
          <div className="order-menu">
            <div className="panel order-table-panel">
              <div className="field">
                <label className="field__label" htmlFor="staff-table">Table</label>
                <select
                  id="staff-table"
                  className="field__input field__select"
                  value={tableId}
                  onChange={(e) => setTableId(e.target.value)}
                >
                  <option value="">Select a table…</option>
                  {tables.map((table) => (
                    <option key={table._id} value={table._id}>
                      Table {table.tableNumber} · {table.capacity}{' '}
                      {table.capacity === 1 ? 'seat' : 'seats'} ·{' '}
                      {TABLE_STATUS_LABELS[table.status] || table.status}
                    </option>
                  ))}
                </select>
                {tables.length === 0 && (
                  <p className="muted field__hint">
                    No tables found yet.{' '}
                    <Link className="text-link" to="/tables">
                      Add tables first
                    </Link>
                    .
                  </p>
                )}
              </div>
            </div>

            {menu.length === 0 ? (
              <div className="empty-state">
                <span className="empty-state__icon" aria-hidden="true">🍽️</span>
                <h2>No menu items yet</h2>
                <p>Add dishes to the menu before taking an order.</p>
                <Link className="btn btn--ghost btn--sm" to="/menu">
                  Go to Menu
                </Link>
              </div>
            ) : (
              <>
                <div className="chips" role="group" aria-label="Filter menu by category">
                  {categories.map((category) => (
                    <button
                      key={category}
                      type="button"
                      className={`chip${activeFilter === category ? ' chip--active' : ''}`}
                      aria-pressed={activeFilter === category}
                      onClick={() => setActiveCategory(category)}
                    >
                      {category}
                    </button>
                  ))}
                </div>

                <div className="menu-grid">
                  {visibleItems.map((item) => {
                    const qty = cart[item._id] || 0;
                    return (
                      <article
                        key={item._id}
                        className={`menu-card${!item.isavailable ? ' menu-card--unavailable' : ''}`}
                      >
                        <div className="menu-card__top">
                          <span className="menu-card__tag">{item.category}</span>
                          {!item.isavailable && (
                            <span className="menu-card__unavailable">Unavailable</span>
                          )}
                        </div>

                        <h3 className="menu-card__name">{item.name}</h3>
                        {item.description && (
                          <p className="menu-card__desc">{item.description}</p>
                        )}

                        <div className="menu-card__footer">
                          <span className="menu-card__price">
                            {currency.format(item.price)}
                          </span>
                          {item.isavailable &&
                            (qty === 0 ? (
                              <button
                                type="button"
                                className="btn btn--primary btn--sm"
                                onClick={() => addItem(item._id)}
                              >
                                Add
                              </button>
                            ) : (
                              <div
                                className="qty-stepper"
                                aria-label={`Quantity for ${item.name}`}
                              >
                                <button
                                  type="button"
                                  className="qty-stepper__btn"
                                  onClick={() => removeItem(item._id)}
                                  aria-label={`Remove one ${item.name}`}
                                >
                                  −
                                </button>
                                <span className="qty-stepper__value">{qty}</span>
                                <button
                                  type="button"
                                  className="qty-stepper__btn"
                                  onClick={() => addItem(item._id)}
                                  aria-label={`Add one more ${item.name}`}
                                >
                                  +
                                </button>
                              </div>
                            ))}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          <aside className="cart" aria-label="Order summary">
            <h2 className="cart__title">
              Order summary <span className="cart__count">{itemCount}</span>
            </h2>

            {cartLines.length === 0 ? (
              <p className="muted">
                No items yet. Add something from the menu to get started.
              </p>
            ) : (
              <>
                <ul className="cart__lines">
                  {cartLines.map(({ item, quantity }) => (
                    <li key={item._id}>
                      <div className="cart__line-info">
                        <span className="cart__line-name">{item.name}</span>
                        <span className="muted cart__line-price">
                          {currency.format(item.price)} each
                        </span>
                      </div>
                      <div className="cart__line-side">
                        <div className="qty-stepper">
                          <button
                            type="button"
                            className="qty-stepper__btn"
                            onClick={() => removeItem(item._id)}
                            aria-label={`Remove one ${item.name}`}
                          >
                            −
                          </button>
                          <span className="qty-stepper__value">{quantity}</span>
                          <button
                            type="button"
                            className="qty-stepper__btn"
                            onClick={() => addItem(item._id)}
                            aria-label={`Add one more ${item.name}`}
                          >
                            +
                          </button>
                        </div>
                        <span className="cart__line-total">
                          {currency.format(item.price * quantity)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="cart__totals">
                  <div>
                    <span>Subtotal</span>
                    <span>{currency.format(subtotal)}</span>
                  </div>
                  <div>
                    <span>Tax (5%)</span>
                    <span>{currency.format(tax)}</span>
                  </div>
                  <div className="cart__grand">
                    <span>Total</span>
                    <span>{currency.format(total)}</span>
                  </div>
                </div>
              </>
            )}

            <form className="cart__form" onSubmit={handleSubmit} noValidate>
              {submitError && (
                <p className="form-error" role="alert">{submitError}</p>
              )}

              <div className="field">
                <label className="field__label" htmlFor="staff-order-notes">
                  Notes for the kitchen (optional)
                </label>
                <textarea
                  id="staff-order-notes"
                  className="field__input field__textarea"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. less spicy, no sugar"
                  rows={2}
                  maxLength={500}
                />
              </div>

              <button
                className="btn btn--primary btn--block"
                type="submit"
                disabled={submitting || itemCount === 0}
              >
                {submitting
                  ? 'Sending order…'
                  : itemCount === 0
                    ? 'Add items to order'
                    : `Send to kitchen · ${currency.format(total)}`}
              </button>
            </form>
          </aside>
        </div>
      )}
    </section>
  );
};

export default NewOrder;
