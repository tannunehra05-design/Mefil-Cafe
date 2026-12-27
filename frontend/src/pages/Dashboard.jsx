import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/authContext';

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
};

const Dashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    api
      .get('/order/stats/summary')
      .then(({ data }) => {
        if (!cancelled) setStats(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.response?.data?.message || 'Could not load today’s summary.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const firstName = (user?.name || 'there').split(' ')[0];

  return (
    <section className="dashboard">
      <header className="dashboard__header">
        <div>
          <p className="dashboard__eyebrow">Mefil Café · Dashboard</p>
          <h1 className="dashboard__title">{getGreeting()}, {firstName}</h1>
          <p className="dashboard__subtitle">Here is how the café is doing today.</p>
        </div>
        <div className="dashboard__actions">
          <Link className="btn btn--ghost btn--sm" to="/order">
            Customer order page
          </Link>
          <span className="dashboard__badge">
            Signed in as <strong>{user?.role}</strong>
          </span>
        </div>
      </header>

      {error && (
        <p className="form-error" role="alert">{error}</p>
      )}

      {loading ? (
        <div className="page-loader">Loading today’s summary…</div>
      ) : stats && (
        <>
          <div className="stats">
            <article className="stat-card stat-card--accent">
              <span className="stat-card__label">Revenue today</span>
              <span className="stat-card__value">{currency.format(stats.revenueToday || 0)}</span>
            </article>
            <article className="stat-card">
              <span className="stat-card__label">Active orders</span>
              <span className="stat-card__value">{stats.activeCount ?? 0}</span>
            </article>
            <article className="stat-card">
              <span className="stat-card__label">Orders today</span>
              <span className="stat-card__value">{stats.todayOrders ?? 0}</span>
            </article>
            <article className="stat-card">
              <span className="stat-card__label">Paid orders today</span>
              <span className="stat-card__value">{stats.paidTodayCount ?? 0}</span>
            </article>
          </div>

          <div className="panel">
            <h2 className="panel__title">Top sellers today</h2>
            {stats.topItems?.length ? (
              <ul className="top-list">
                {stats.topItems.map((item, index) => (
                  <li key={item._id}>
                    <span className="top-list__name">
                      <span className="top-list__rank">{index + 1}</span>
                      {item._id}
                    </span>
                    <span className="top-list__qty">{item.quantity} sold</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">No paid orders yet today — top sellers will appear here.</p>
            )}
          </div>
        </>
      )}
    </section>
  );
};

export default Dashboard;
