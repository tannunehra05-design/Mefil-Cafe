import { useAuth } from '../context/authContext';
import CustomerOrder from './CustomerOrder';
import Dashboard from './Dashboard';

// Guests landing on "/" go straight to customer ordering; staff see the dashboard.
const Home = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="page-loader">Checking your session…</div>;
  }

  return user ? <Dashboard /> : <CustomerOrder />;
};

export default Home;
