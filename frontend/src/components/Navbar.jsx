import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/authContext';

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const linkClass = ({ isActive }) => (isActive ? 'active' : undefined);

  return (
    <header className="navbar">
      <Link to="/" className="navbar__brand">
        <span className="navbar__mark" aria-hidden="true">☕</span>
        <span>Mefil</span>
      </Link>

      {user && (
        <nav className="navbar__links" aria-label="Main navigation">
          <NavLink to="/" end className={linkClass}>Dashboard</NavLink>
          <NavLink to="/new-order" className={linkClass}>New order</NavLink>
          <NavLink to="/orders" className={linkClass}>Orders</NavLink>
          <NavLink to="/menu" className={linkClass}>Menu</NavLink>
          {user.role === 'admin' && (
            <NavLink to="/tables" className={linkClass}>Tables</NavLink>
          )}
        </nav>
      )}

      <div className="navbar__user">
        {user ? (
          <>
            <span className="navbar__who">
              {user.name} <em>· {user.role}</em>
            </span>
            <button type="button" className="btn btn--ghost" onClick={handleLogout}>
              Sign out
            </button>
          </>
        ) : (
          <>
            <Link className="btn btn--primary" to="/order">Order now</Link>
            <Link className="btn btn--ghost" to="/login">Sign In</Link>
          </>
        )}
      </div>
    </header>
  );
};

export default Navbar;
