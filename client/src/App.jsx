import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Dashboard from './pages/Dashboard.jsx';
import DeviceMonitoring from './pages/DeviceMonitoring.jsx';
import Inventory from './pages/Inventory.jsx';
import Login from './pages/Login.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import Personnel from './pages/Personnel.jsx';
import Reports from './pages/Reports.jsx';
import SignUp from './pages/SignUp.jsx';
import Users from './pages/Users.jsx';
import { useAuth } from './state/AuthContext.jsx';

function Protected({ children, adminOnly = false }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-8 text-sm text-slate-500">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (adminOnly && user.role_name !== 'admin') return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/signup" element={<SignUp />} />
      <Route
        path="/"
        element={
          <Protected>
            <Layout />
          </Protected>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="personnel" element={
          <Protected adminOnly>
            <Personnel />
          </Protected>
        } />
        <Route
          path="users"
          element={
            <Protected adminOnly>
              <Users />
            </Protected>
          }
        />
        <Route path="inventory" element={<Inventory />} />
        <Route path="monitoring" element={<DeviceMonitoring />} />
        <Route
          path="reports"
          element={
            <Protected adminOnly>
              <Reports />
            </Protected>
          }
        />
      </Route>
    </Routes>
  );
}
