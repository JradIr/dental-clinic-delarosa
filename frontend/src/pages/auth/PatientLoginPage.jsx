import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { FaEnvelope, FaLock, FaSignInAlt } from 'react-icons/fa';
import PatientAuthButton from '../../components/auth/patient/PatientAuthButton';
import PatientAuthDivider from '../../components/auth/patient/PatientAuthDivider';
import PatientAuthField from '../../components/auth/patient/PatientAuthField';
import PatientAuthShell from '../../components/auth/patient/PatientAuthShell';
import GoogleContinueButton, { googleClientId } from '../../components/auth/patient/GoogleContinueButton';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useAuth } from '../../hooks/useAuth';
import { getSafeDashboardPath } from '../../utils/auth';
import { hasRole, isClinicStaff } from '../../utils/permissions';
import { DASHBOARD_PATHS, ROLES } from '../../utils/constants';
import { consumeTabAuthNotice, getLoginPortal, setLoginPortal } from '../../utils/storage';
import { staffDashboardForTab, tabIsStaffSession } from '../../utils/sessionRestore';
import { parseLoginError } from '../../utils/formatters';

export default function PatientLoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, login, loginWithGoogle, logout, isAuthenticated, loading: authLoading } = useAuth();
  const showGoogle = Boolean(googleClientId());
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(() => consumeTabAuthNotice());
  const [registrationAlert, setRegistrationAlert] = useState(
    () => location.state?.registrationSuccess ?? false
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (location.state?.registrationSuccess) {
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.pathname, location.state?.registrationSuccess, navigate]);

  useEffect(() => {
    if (!authLoading && isAuthenticated && user && !hasRole(user, ROLES.USER) && !isClinicStaff(user)) {
      logout();
      setError('Your session was invalid. Please sign in again.');
    }
  }, [authLoading, isAuthenticated, user, logout]);

  if (authLoading) {
    return <LoadingSpinner fullPage label="Checking session..." />;
  }

  if (isAuthenticated && user) {
    const portal = getLoginPortal();
    if (tabIsStaffSession(portal, user)) {
      const staffDest = staffDashboardForTab(portal, user);
      if (staffDest) return <Navigate to={staffDest} replace />;
    }
    if (hasRole(user, ROLES.USER)) {
      return <Navigate to={DASHBOARD_PATHS[ROLES.USER]} replace />;
    }
    const staffDest = getSafeDashboardPath(user);
    if (staffDest) {
      return <Navigate to={staffDest} replace />;
    }
  }

  const finishPatientLogin = async (loggedInUser) => {
    if (!hasRole(loggedInUser, ROLES.USER)) {
      await logout();
      setError('This account is not a patient account. Please use the correct portal.');
      return;
    }
    setLoginPortal(ROLES.USER);
    navigate(DASHBOARD_PATHS[ROLES.USER], { replace: true });
  };

  const handleGoogleSuccess = async (credential) => {
    setError('');
    setLoading(true);
    try {
      const loggedInUser = await loginWithGoogle(credential);
      await finishPatientLogin(loggedInUser);
    } catch (err) {
      setError(await parseLoginError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const loggedInUser = await login(email, password, { portal: 'patient' });
      await finishPatientLogin(loggedInUser);
    } catch (err) {
      setError(await parseLoginError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <PatientAuthShell
      heading="Barnabas Dental"
      copy="Your chair’s still warm — sign in and we’ll pick up the smile from here."
      title="Patient"
    >
      {error && (
        <div className="patient-auth-alert patient-auth-alert--error" role="alert">
          {error}
        </div>
      )}

      {registrationAlert && (
        <div className="patient-auth-alert patient-auth-alert--success" role="status">
          <span className="block font-semibold">Email confirmed</span>
          <span className="mt-1 block">You can sign in with your email and password.</span>
          <button
            type="button"
            onClick={() => setRegistrationAlert(false)}
            className="mt-2 text-xs font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {showGoogle && (
        <>
          <GoogleContinueButton
            onSuccess={handleGoogleSuccess}
            onError={() => setError('Google sign-in was cancelled. You can use email instead.')}
            disabled={loading}
          />
          <PatientAuthDivider />
        </>
      )}

      <form onSubmit={handleSubmit}>
        <PatientAuthField
          icon={FaEnvelope}
          label="Email"
          name="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
        />

        <PatientAuthField
          icon={FaLock}
          label="Password"
          name="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          showToggle
        />

        <div className="patient-auth-forgot">
          <Link to="/forgot-password">Forgot password?</Link>
        </div>

        <PatientAuthButton loading={loading} icon={FaSignInAlt}>
          {loading ? 'Signing in...' : 'Go to Dashboard'}
        </PatientAuthButton>
      </form>

      <PatientAuthDivider />
      <p className="patient-auth-switch">
        New patient? <Link to="/register">Create an account</Link>
      </p>
      <Link to="/" className="patient-auth-back">
        ← Back to home
      </Link>
    </PatientAuthShell>
  );
}
