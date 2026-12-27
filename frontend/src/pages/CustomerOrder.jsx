import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../api/axios';

const TAX_RATE = 0.05;
const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});
const round2 = (n) => Math.round(n * 100) / 100;

const CustomerOrder = () => {
  const [searchParams] = useSearchParams();
  const initialTable = searchParams.get('table') || '';

  const [menu, setMenu] = useState([]);
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [tableNumber, setTableNumber] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [cart, setCart] = useState({});
  const [customerName, setCustomerName] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [placedOrder, setPlacedOrder] = useState(null);

  useEffect(() => {
    let cancelled = false;

    Promise.all([api.get('/public/menu'), api.get('/public/tables')])
      .then(([menuRes, tablesRes]) => {
        if (cancelled) return;
        const items = menuRes.data.items || [];
        const tableList = tablesRes.data.tables || [];

        setMenu(items);
        setTables(tableList);

        const match = tableList.find((t) => String(t.tableNumber) === String(initialTable));
        if (match) setTableNumber(String(match.tableNumber));
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(
          err.response?.data?.message ||
            'Could not load the menu. Make sure the café server is running and try again.'
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [initialTable]);

  const categories = useMemo(
    () => ['All', ...new Set(menu.map((item) => item.category))],
    [menu]
  );

  const visibleItems = useMemo(
    () =>
      activeCategory === 'All'
        ? menu
        : menu.filter((item) => item.category === activeCategory),
    [menu, activeCategory]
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

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setSubmitError('');

    if (!tableNumber) {
      setSubmitError('Please select your table number first.');
      return;
    }
    if (cartLines.length === 0) {
      setSubmitError('Please add at least one item to your order.');
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await api.post('/public/orders', {
        tableNumber: Number(tableNumber),
        customerName: customerName.trim(),
        notes: notes.trim(),
        items: cartLines.map((line) => ({
          menuItemId: line.item._id,
          quantity: line.quantity,
        })),
      });

      setPlacedOrder(data.order);
      setCart({});
      setNotes('');
    } catch (err) {
      if (err.response?.data?.message) {
        setSubmitError(err.response.data.message);
      } else if (err.code === 'ERR_NETWORK' || !err.response) {
        setSubmitError('Cannot reach the café server. Please make sure it is running and try again.');
      } else {
        setSubmitError('Could not place your order. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleNewOrder = () => {
    setPlacedOrder(null);
    setSubmitError('');
  };

  if (placedOrder) {
    return (
      <section className="order-page">
        <div className="order-success">
          <span className="order-success__icon" aria-hidden="true">✅</span>
          <p className="auth__eyebrow">Mefil Café · Order confirmed</p>
          <h1>Order placed!</h1>
          <p className="order-success__meta">
            Order <strong>{placedOrder.orderNumber}</strong> · Table {placedOrder.tableNumber}
          </p>
          <p className="muted">
            Show this order number to our staff. Payment will be collected at the counter.
          </p>

          <ul className="top-list order-success__list">
            {placedOrder.items.map((item, index) => (
              <li key={`${item.name}-${index}`}>
                <span className="top-list__name">{item.quantity} × {item.name}</span>
                <span>{currency.format(item.price * item.quantity)}</span>
              </li>
            ))}
          </ul>

          <div className="order-success__totals">
            <div><span>Subtotal</span><span>{currency.format(placedOrder.subtotal)}</span></div>
            <div><span>Tax (5%)</span><span>{currency.format(placedOrder.tax || 0)}</span></div>
            <div className="order-success__grand">
              <span>Total</span><span>{currency.format(placedOrder.total)}</span>
            </div>
          </div>

          <button type="button" className="btn btn--primary btn--block" onClick={handleNewOrder}>
            Place another order
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="order-page">
      <header className="order-hero">
        <p className="dashboard__eyebrow">Mefil Café · Customer ordering</p>
        <h1 className="order-hero__title">Order from your table</h1>
        <p className="dashboard__subtitle">
          Pick your table, choose what you love, and we’ll bring it over fresh.
        </p>
      </header>

      {loadError && <p className="form-error" role="alert">{loadError}</p>}

      {loading ? (
        <div className="page-loader">Loading the menu…</div>
      ) : !loadError && (
        <div className="order-layout">
          <div className="order-menu">
            <div className="panel order-table-panel">
              <div className="field">
                <label className="field__label" htmlFor="order-table">Your table number</label>
                <select
                  id="order-table"
                  className="field__input field__select"
                  value={tableNumber}
                  onChange={(e) => setTableNumber(e.target.value)}
                >
                  <option value="">Select your table…</option>
                  {tables.map((table) => (
                    <option key={table._id} value={String(table.tableNumber)}>
                      Table {table.tableNumber} · seats {table.capacity}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="chips" role="group" aria-label="Filter menu by category">
              {categories.map((category) => (
                <button
                  key={category}
                  type="button"
                  className={`chip${activeCategory === category ? ' chip--active' : ''}`}
                  aria-pressed={activeCategory === category}
                  onClick={() => setActiveCategory(category)}
                >
                  {category}
                </button>
              ))}
            </div>

            {visibleItems.length === 0 ? (
              <p className="muted">No items in this category right now.</p>
            ) : (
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
                        <span className="menu-card__price">{currency.format(item.price)}</span>
                        {item.isavailable && (
                          qty === 0 ? (
                            <button
                              type="button"
                              className="btn btn--primary btn--sm"
                              onClick={() => addItem(item._id)}
                            >
                              Add
                            </button>
                          ) : (
                            <div className="qty-stepper" aria-label={`Quantity for ${item.name}`}>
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
                          )
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          <aside className="cart" aria-label="Your order">
            <h2 className="cart__title">
              Your order <span className="cart__count">{itemCount}</span>
            </h2>

            {cartLines.length === 0 ? (
              <p className="muted">Your cart is empty. Add something delicious from the menu.</p>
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
                  <div><span>Subtotal</span><span>{currency.format(subtotal)}</span></div>
                  <div><span>Tax (5%)</span><span>{currency.format(tax)}</span></div>
                  <div className="cart__grand"><span>Total</span><span>{currency.format(total)}</span></div>
                </div>
              </>
            )}

            <form className="cart__form" onSubmit={handlePlaceOrder} noValidate>
              {submitError && (
                <p className="form-error" role="alert">{submitError}</p>
              )}

              <div className="field">
                <label className="field__label" htmlFor="order-name">Your name (optional)</label>
                <input
                  id="order-name"
                  className="field__input"
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Tannu"
                  maxLength={60}
                  autoComplete="name"
                />
              </div>

              <div className="field">
                <label className="field__label" htmlFor="order-notes">Notes for the kitchen (optional)</label>
                <textarea
                  id="order-notes"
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
                  ? 'Placing order…'
                  : itemCount === 0
                    ? 'Add items to order'
                    : `Place order · ${currency.format(total)}`}
              </button>
            </form>
          </aside>
        </div>
      )}
    </section>
  );
};

export default CustomerOrder;
