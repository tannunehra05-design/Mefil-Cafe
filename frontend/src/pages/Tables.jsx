import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/authContext';
import Modal from '../components/Modal';

const TABLE_STATUSES = ['available', 'occupied', 'reserved'];
const STATUS_LABELS = {
  available: 'Available',
  occupied: 'Occupied',
  reserved: 'Reserved',
};

const EMPTY_FORM = { tableNumber: '', capacity: '' };

const getErrorMessage = (err, fallback) => {
  if (err.response?.data?.message) return err.response.data.message;
  if (err.code === 'ERR_NETWORK' || !err.response) {
    return 'Cannot reach the café server. Please make sure it is running and try again.';
  }
  return fallback;
};

const Tables = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState('');

  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (!isAdmin) return undefined;
    let cancelled = false;

    api
      .get('/tables')
      .then(({ data }) => {
        if (cancelled) return;
        setTables(data.tables || []);
        setLoadError('');
      })
      .catch((err) => {
        if (!cancelled) setLoadError(getErrorMessage(err, 'Could not load tables.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isAdmin, reloadTick]);

  const loadTables = useCallback(async () => {
    try {
      const { data } = await api.get('/tables');
      setTables(data.tables || []);
      setLoadError('');
    } catch (err) {
      setLoadError(getErrorMessage(err, 'Could not load tables.'));
    } finally {
      setLoading(false);
    }
  }, []);

  const retryLoad = () => {
    setLoadError('');
    setLoading(true);
    setReloadTick((n) => n + 1);
  };

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setFormError('');
    setModal({ mode: 'create' });
  };

  const openEdit = (table) => {
    setForm({
      tableNumber: String(table.tableNumber ?? ''),
      capacity: String(table.capacity ?? ''),
    });
    setFormError('');
    setModal({ mode: 'edit', table });
  };

  const closeModal = () => {
    if (saving) return;
    setModal(null);
    setFormError('');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');

    const tableNumber = Number(form.tableNumber);
    const capacity = Number(form.capacity);

    if (!Number.isInteger(tableNumber) || tableNumber < 1) {
      setFormError('Table number must be a whole number (1 or more).');
      return;
    }
    if (!Number.isInteger(capacity) || capacity < 1) {
      setFormError('Capacity must be a whole number (1 or more).');
      return;
    }
    if (modal.mode === 'edit' && capacity < 1) return;

    setSaving(true);
    try {
      const payload = { tableNumber, capacity };
      if (modal.mode === 'create') {
        await api.post('/tables', payload);
      } else {
        await api.put(`/tables/${modal.table._id}`, payload);
      }
      await loadTables();
      setModal(null);
    } catch (err) {
      setFormError(getErrorMessage(err, 'Could not save the table.'));
    } finally {
      setSaving(false);
    }
  };

  const handleStatus = async (table, status) => {
    setBusyId(table._id);
    setActionError('');
    try {
      const { data } = await api.put(`/tables/${table._id}`, { status });
      if (data.table) {
        setTables((prev) => prev.map((t) => (t._id === table._id ? data.table : t)));
      }
    } catch (err) {
      setActionError(getErrorMessage(err, 'Could not update the table status.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (table) => {
    const confirmed = window.confirm(
      `Delete table ${table.tableNumber}? Existing orders keep their table number, but this table will be removed from the list.`
    );
    if (!confirmed) return;

    setBusyId(table._id);
    setActionError('');
    try {
      await api.delete(`/tables/${table._id}`);
      setTables((prev) => prev.filter((t) => t._id !== table._id));
    } catch (err) {
      setActionError(getErrorMessage(err, 'Could not delete the table.'));
    } finally {
      setBusyId(null);
    }
  };

  if (!isAdmin) {
    return (
      <section className="manage-page">
        <div className="empty-state">
          <span className="empty-state__icon" aria-hidden="true">🔒</span>
          <h2>Admin access required</h2>
          <p>
            Only café admins can manage tables. You are signed in as {user?.role || 'staff'}.
          </p>
          <Link className="btn btn--ghost btn--sm" to="/">
            Back to dashboard
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="manage-page">
      <header className="page-head">
        <div>
          <p className="dashboard__eyebrow">Mefil Café · Tables</p>
          <h1 className="dashboard__title">Tables</h1>
          <p className="dashboard__subtitle">
            Manage table numbers, seating capacity and floor status.
          </p>
        </div>
        <div className="page-head__actions">
          <button type="button" className="btn btn--primary" onClick={openCreate}>
            + Add table
          </button>
        </div>
      </header>

      {actionError && (
        <p className="form-error" role="alert">{actionError}</p>
      )}

      {loading ? (
        <div className="page-loader">Loading tables…</div>
      ) : loadError && tables.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state__icon" aria-hidden="true">⚠️</span>
          <h2>Could not load tables</h2>
          <p>{loadError}</p>
          <button type="button" className="btn btn--primary btn--sm" onClick={retryLoad}>
            Try again
          </button>
        </div>
      ) : tables.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state__icon" aria-hidden="true">🪑</span>
          <h2>No tables yet</h2>
          <p>Add your first table so customers and staff can start taking orders.</p>
          <button type="button" className="btn btn--primary btn--sm" onClick={openCreate}>
            + Add your first table
          </button>
        </div>
      ) : (
        <div className="tables-grid">
          {tables.map((table) => (
            <article key={table._id} className="table-card">
              <div className="table-card__head">
                <div>
                  <h2 className="table-card__number">Table {table.tableNumber}</h2>
                  <p className="table-card__seats">
                    {table.capacity} {table.capacity === 1 ? 'seat' : 'seats'}
                  </p>
                </div>
                <span className={`status-badge status-badge--${table.status}`}>
                  {STATUS_LABELS[table.status] || table.status}
                </span>
              </div>

              <div className="field">
                <label className="field__label" htmlFor={`table-status-${table._id}`}>
                  Set status
                </label>
                <select
                  id={`table-status-${table._id}`}
                  className="field__input field__select table-card__select"
                  value={table.status}
                  onChange={(e) => handleStatus(table, e.target.value)}
                  disabled={busyId === table._id}
                >
                  {TABLE_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {STATUS_LABELS[status]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="table-card__actions">
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => openEdit(table)}
                  disabled={busyId === table._id}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm menu-delete"
                  onClick={() => handleDelete(table)}
                  disabled={busyId === table._id}
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {modal && (
        <Modal
          title={modal.mode === 'create' ? 'Add table' : `Edit table ${modal.table.tableNumber}`}
          subtitle={
            modal.mode === 'create'
              ? 'New tables start as available.'
              : 'Update the table number or seating capacity.'
          }
          onClose={closeModal}
        >
          <form className="modal__form" onSubmit={handleSave} noValidate>
            {formError && (
              <p className="form-error" role="alert">{formError}</p>
            )}

            <div className="modal__row">
              <div className="field">
                <label className="field__label" htmlFor="table-number">Table number</label>
                <input
                  id="table-number"
                  className="field__input"
                  type="number"
                  min="1"
                  step="1"
                  inputMode="numeric"
                  value={form.tableNumber}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, tableNumber: e.target.value }))
                  }
                  placeholder="e.g. 6"
                  required
                />
              </div>

              <div className="field">
                <label className="field__label" htmlFor="table-capacity">Capacity (seats)</label>
                <input
                  id="table-capacity"
                  className="field__input"
                  type="number"
                  min="1"
                  step="1"
                  inputMode="numeric"
                  value={form.capacity}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, capacity: e.target.value }))
                  }
                  placeholder="e.g. 4"
                  required
                />
              </div>
            </div>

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
                {saving ? 'Saving…' : modal.mode === 'create' ? 'Add table' : 'Save changes'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
};

export default Tables;
