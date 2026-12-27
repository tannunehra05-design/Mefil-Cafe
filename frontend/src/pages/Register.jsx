import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/authContext';

const Register = () => {
  const { user, register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/" replace />;
  }

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.name.trim() || !form.email.trim() || !form.password) {
      setError('Please fill in your name, email and password.');
      return;
    }
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (form.password !== form.confirm) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      navigate('/', { replace: true });
    } catch (err) {
      if (err.response?.data?.message) {
        setError(err.response.data.message);
      } else if (err.code === 'ERR_NETWORK' || !err.response) {
        setError('Cannot reach the server. Make sure the backend is running on http://localhost:5000.');
      } else {
        setError('Unable to create your account. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="auth">
      <form className="auth__card" onSubmit={handleSubmit} noValidate>
        <p className="auth__eyebrow">Mefil Café · Staff portal</p>
        <h1 className="auth__title">Create your account</h1>
        <p className="auth__subtitle">Join the team and start managing the café floor.</p>

        <p className="auth__hint">
          Tip: the very first account created becomes the café admin.
        </p>

        {error && (
          <p className="form-error" role="alert">{error}</p>
        )}

        <div className="field">
          <label className="field__label" htmlFor="register-name">Full name</label>
          <input
            id="register-name"
            className="field__input"
            type="text"
            name="name"
            value={form.name}
            onChange={handleChange}
            placeholder="e.g. Tannu Mehra"
            autoComplete="name"
            required
          />
        </div>

        <div className="field">
          <label className="field__label" htmlFor="register-email">Email</label>
          <input
            id="register-email"
            className="field__input"
            type="email"
            name="email"
            value={form.email}
            onChange={handleChange}
            placeholder="you@mefil.cafe"
            autoComplete="email"
            required
          />
        </div>

        <div className="field">
          <label className="field__label" htmlFor="register-password">Password</label>
          <div className="field__control">
            <input
              id="register-password"
              className="field__input field__input--with-toggle"
              type={showPassword ? 'text' : 'password'}
              name="password"
              value={form.password}
              onChange={handleChange}
              placeholder="At least 6 characters"
              autoComplete="new-password"
              required
            />
            <button
              type="button"
              className="field__toggle"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              title={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? '🙈' : '👁️'}
            </button>
          </div>
        </div>

        <div className="field">
          <label className="field__label" htmlFor="register-confirm">Confirm password</label>
          <div className="field__control">
            <input
              id="register-confirm"
              className="field__input field__input--with-toggle"
              type={showConfirm ? 'text' : 'password'}
              name="confirm"
              value={form.confirm}
              onChange={handleChange}
              placeholder="Repeat your password"
              autoComplete="new-password"
              required
            />
            <button
              type="button"
              className="field__toggle"
              onClick={() => setShowConfirm((visible) => !visible)}
              aria-label={showConfirm ? 'Hide password' : 'Show password'}
              aria-pressed={showConfirm}
              title={showConfirm ? 'Hide password' : 'Show password'}
            >
              {showConfirm ? '🙈' : '👁️'}
            </button>
          </div>
        </div>

        <button className="btn btn--primary btn--block" type="submit" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Create account'}
        </button>

        <p className="auth__footer">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </form>
    </section>
  );
};

export default Register;
