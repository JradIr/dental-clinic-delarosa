import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { getSafeDashboardPath } from '../../utils/auth';
import { hasRole } from '../../utils/permissions';
import { DASHBOARD_PATHS, ROLES } from '../../utils/constants';
import { consumeTabAuthNotice, setLoginPortal } from '../../utils/storage';
import ErrorMessage from '../common/ErrorMessage';
import LoadingSpinner, { ButtonPending } from '../common/LoadingSpinner';
import { parseApiError } from '../../utils/formatters';

export default function RoleLoginForm({
  role,
  title,
  subtitle,
  registerLink,
  forgotPasswordLink,
}) {
  const navigate = useNavigate();
  const { login, logout, isAuthenticated, loading: authLoading, user } = useAuth();
  const targetDashboard = DASHBOARD_PATHS[role];
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(() => consumeTabAuthNotice());
  const [loading, setLoading] = useState(false);

  if (authLoading) {
    return <LoadingSpinner label="Checking session..." />;
  }

  if (isAuthenticated && user) {
    if (hasRole(user, role) || (role === ROLES.ADMIN && user.is_superuser)) {
      return <Navigate to={targetDashboard} replace />;
    }
    const dest = getSafeDashboardPath(user);
    if (dest) {
      return <Navigate to={dest} replace />;
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(email, password);
      const isAuthorized =
        role === ROLES.ADMIN
          ? user.is_superuser || hasRole(user, role)
          : hasRole(user, role);

      if (!isAuthorized) {
        await logout();
        setError('This account is not authorized for this portal. Use the correct login page.');
        return;
      }
      setLoginPortal(role);
      navigate(DASHBOARD_PATHS[role], { replace: true });
    } catch (err) {
      setError(parseApiError(err) || 'Login failed. Check your email and password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card w-full max-w-md">
      <p className="text-sm font-medium text-clinic-500">{subtitle}</p>
      <h1 className="mt-1 text-2xl font-bold text-clinic-heading">{title}</h1>
      <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
        <ErrorMessage message={error} />
        <label className="label">
          Email
          <input
            className="input"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label className="label">
          Password
          <input
            className="input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        <button type="submit" className="btn-primary w-full" disabled={loading}>
          <ButtonPending pending={loading} pendingLabel="Signing in…">
            Sign in
          </ButtonPending>
        </button>
        {forgotPasswordLink && (
          <p className="text-center text-sm">
            <Link to={forgotPasswordLink} className="text-clinic-500 hover:text-clinic-700">
              Forgot password?
            </Link>
          </p>
        )}
        {registerLink && (
          <p className="text-center text-sm text-clinic-body">
            No account?{' '}
            <Link to={registerLink} className="text-clinic-500 hover:text-clinic-700">
              Register as patient
            </Link>
          </p>
        )}
      </form>
    </div>
  );
}
