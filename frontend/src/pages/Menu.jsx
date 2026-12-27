import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/authContext';
import Modal from '../components/Modal';

const CATEGORIES = [
  'coffee',
  'tea',
  'Cold Brew',
  'Scatters',
  'Main Course',
  'Dessert',
  'Breakfast',
  'Other',
];

const CATEGORY_LABELS = {
  coffee: 'Coffee',
  tea: 'Tea',
  'Cold Brew': 'Cold Brew',
  Scatters: 'Scatters',
  'Main Course': 'Main Course',
  Dessert: 'Dessert',
  Breakfast: 'Breakfast',
  Other: 'Other',
};

const EMPTY_FORM = {
  name: '',
  category: 'Main Course',
  price: '',
  description: '',
  isavailable: true,
};

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

const getErrorMessage = (err, fallback) => {
  if (err.response?.data?.message) return err.response.data.message;
  if (err.code === 'ERR_NETWORK' || !err.response) {
    return 'Cannot reach the café server. Please make sure it is running and try again.';
  }
  return fallback;
};

const Menu = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState('All');
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState('');

  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let cancelled = false;

    api
      .get('/menu')
      .then(({ data }) => {
        if (cancelled) return;
        setItems(data.items || []);
        setLoadError('');
      })
      .catch((err) => {
        if (!cancelled) setLoadError(getErrorMessage(err, 'Could not load the menu.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const loadMenu = useCallback(async () => {
    try {
      const { data } = await api.get('/menu');
      setItems(data.items || []);
      setLoadError('');
    } catch (err) {
      setLoadError(getErrorMessage(err, 'Could not load the menu.'));
    } finally {
      setLoading(false);
    }
  }, []);

  const retryLoad = () => {
    setLoadError('');
    setLoading(true);
    setReloadTick((n) => n + 1);
  };

  const categories = useMemo(
    () => ['All', ...new Set(items.map((item) => item.category))],
    [items]
  );

  const activeFilter = categories.includes(filter) ? filter : 'All';

  const counts = useMemo(() => {
    const result = { All: items.length };
    items.forEach((item) => {
      result[item.category] = (result[item.category] || 0) + 1;
    });
    return result;
  }, [items]);

  const visibleItems = useMemo(
    () =>
      activeFilter === 'All'
        ? items
        : items.filter((item) => item.category === activeFilter),
    [items, activeFilter]
  );

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setFormError('');
    setModal({ mode: 'create' });
  };

  const openEdit = (item) => {
    setForm({
      name: item.name || '',
      category: item.category || 'Other',
      price: String(item.price ?? ''),
      description: item.description || '',
      isavailable: Boolean(item.isavailable),
    });
    setFormError('');
    setModal({ mode: 'edit', item });
  };

  const closeModal = () => {
    if (saving) return;
    setModal(null);
    setFormError('');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');

    const price = Number(form.price);
    if (!form.name.trim()) {
      setFormError('Item name is required.');
      return;
    }
    if (form.price === '' || !Number.isFinite(price) || price < 0) {
      setFormError('Enter a valid price (0 or more).');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        category: form.category,
        price,
        description: form.description.trim(),
        isavailable: form.isavailable,
      };
      if (modal.mode === 'create') {
        await api.post('/menu', payload);
      } else {
        await api.put(`/menu/${modal.item._id}`, payload);
      }
      await loadMenu();
      setModal(null);
    } catch (err) {
      setFormError(getErrorMessage(err, 'Could not save the menu item.'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (item) => {
    setBusyId(item._id);
    setActionError('');
    try {
      const { data } = await api.put(`/menu/${item._id}`, {
        isavailable: !item.isavailable,
      });
      const updated = data.item || { ...item, isavailable: !item.isavailable };
      setItems((prev) => prev.map((i) => (i._id === item._id ? updated : i)));
    } catch (err) {
      setActionError(getErrorMessage(err, 'Could not update availability.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item) => {
    const confirmed = window.confirm(
      `Delete "${item.name}" from the menu? This cannot be undone.`
    );
    if (!confirmed) return;

    setBusyId(item._id);
    setActionError('');
    try {
      await api.delete(`/menu/${item._id}`);
      setItems((prev) => prev.filter((i) => i._id !== item._id));
    } catch (err) {
      setActionError(getErrorMessage(err, 'Could not delete the menu item.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="manage-page">
      <header className="page-head">
        <div>
          <p className="dashboard__eyebrow">Mefil Café · Menu</p>
          <h1 className="dashboard__title">Menu</h1>
          <p className="dashboard__subtitle">
            {isAdmin
              ? 'Add dishes, update prices and control what is available for customers today.'
              : 'Browse what the café is serving today.'}
          </p>
        </div>
        <div className="page-head__actions">
          {isAdmin ? (
            <button type="button" className="btn btn--primary" onClick={openCreate}>
              + Add item
            </button>
          ) : (
            <span className="page-head__note">Read-only · only admins can edit the menu</span>
          )}
        </div>
      </header>

      {actionError && (
        <p className="form-error" role="alert">{actionError}</p>
      )}

      {loading ? (
        <div className="page-loader">Loading the menu…</div>
      ) : loadError && items.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state__icon" aria-hidden="true">⚠️</span>
          <h2>Could not load the menu</h2>
          <p>{loadError}</p>
          <button type="button" className="btn btn--primary btn--sm" onClick={retryLoad}>
            Try again
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state__icon" aria-hidden="true">🍽️</span>
          <h2>No menu items yet</h2>
          <p>
            {isAdmin
              ? 'Add your first dish or drink and it will appear on the customer ordering page.'
              : 'The café has not published any menu items yet.'}
          </p>
          {isAdmin && (
            <button type="button" className="btn btn--primary btn--sm" onClick={openCreate}>
              + Add your first item
            </button>
          )}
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
                onClick={() => setFilter(category)}
              >
                {CATEGORY_LABELS[category] || category}
                <span className="chip__count">{counts[category] || 0}</span>
              </button>
            ))}
          </div>

          <div className="menu-grid">
            {visibleItems.map((item) => (
              <article key={item._id} className="menu-card menu-card--managed">
                <div className="menu-card__top">
                  <span className="menu-card__tag">
                    {CATEGORY_LABELS[item.category] || item.category}
                  </span>
                  <span
                    className={`status-badge ${
                      item.isavailable ? 'status-badge--available' : 'status-badge--unavailable'
                    }`}
                  >
                    {item.isavailable ? 'Available' : 'Unavailable'}
                  </span>
                </div>

                <h3 className="menu-card__name">{item.name}</h3>
                {item.description && (
                  <p className="menu-card__desc">{item.description}</p>
                )}

                <div className="menu-card__footer">
                  <span className="menu-card__price">{currency.format(item.price)}</span>
                </div>

                {isAdmin && (
                  <div className="menu-card__actions">
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => handleToggle(item)}
                      disabled={busyId === item._id}
                    >
                      {busyId === item._id
                        ? 'Saving…'
                        : item.isavailable
                          ? 'Mark unavailable'
                          : 'Mark available'}
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => openEdit(item)}
                      disabled={busyId === item._id}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm menu-delete"
                      onClick={() => handleDelete(item)}
                      disabled={busyId === item._id}
                    >
                      Delete
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        </>
      )}

      {modal && (
        <Modal
          title={modal.mode === 'create' ? 'Add menu item' : 'Edit menu item'}
          subtitle={
            modal.mode === 'create'
              ? 'This will appear on the customer ordering page.'
              : modal.item.name
          }
          onClose={closeModal}
        >
          <form className="modal__form" onSubmit={handleSave} noValidate>
            {formError && (
              <p className="form-error" role="alert">{formError}</p>
            )}

            <div className="field">
              <label className="field__label" htmlFor="menu-name">Name</label>
              <input
                id="menu-name"
                className="field__input"
                type="text"
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="e.g. Masala Chai"
                maxLength={80}
                required
              />
            </div>

            <div className="modal__row">
              <div className="field">
                <label className="field__label" htmlFor="menu-category">Category</label>
                <select
                  id="menu-category"
                  className="field__input field__select"
                  value={form.category}
                  onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                >
                  {CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {CATEGORY_LABELS[category] || category}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label className="field__label" htmlFor="menu-price">Price (₹)</label>
                <input
                  id="menu-price"
                  className="field__input"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={form.price}
                  onChange={(e) => setForm((prev) => ({ ...prev, price: e.target.value }))}
                  placeholder="0.00"
                  required
                />
              </div>
            </div>

            <div className="field">
              <label className="field__label" htmlFor="menu-desc">Description (optional)</label>
              <textarea
                id="menu-desc"
                className="field__input field__textarea"
                rows={3}
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Short description shown to customers"
                maxLength={300}
              />
            </div>

            <label className="checkbox-field" htmlFor="menu-available">
              <input
                id="menu-available"
                type="checkbox"
                checked={form.isavailable}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, isavailable: e.target.checked }))
                }
              />
              Available for ordering
            </label>

            <div className="modal__actions">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={closeModal}
                disabled={saving}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn--primary" disabled={saving}>
                {saving ? 'Saving…' : modal.mode === 'create' ? 'Add item' : 'Save changes'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
};

export default Menu;
