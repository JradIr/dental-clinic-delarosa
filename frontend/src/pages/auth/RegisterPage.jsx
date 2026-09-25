import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { FaEnvelope, FaLock, FaUser, FaUserPlus } from 'react-icons/fa';
import PatientAuthButton from '../../components/auth/patient/PatientAuthButton';
import PatientAuthDivider from '../../components/auth/patient/PatientAuthDivider';
import PatientAuthField from '../../components/auth/patient/PatientAuthField';
import PatientAuthShell from '../../components/auth/patient/PatientAuthShell';
import PasswordInput from '../../components/common/PasswordInput';
import Toast from '../../components/common/Toast';
import { useAuth } from '../../hooks/useAuth';
import { parseApiError } from '../../utils/formatters';

function clearPasswords(prev) {
  return { ...prev, password: '', password_confirm: '' };
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const { register, isAuthenticated } = useAuth();
  const [form, setForm] = useState({
    email: '',
    first_name: '',
    last_name: '',
    password: '',
    password_confirm: '',
  });
  const [loading, setLoading] = useState(false);
  const [errorToast, setErrorToast] = useState(null);

  if (isAuthenticated) return <Navigate to="/patient/dashboard" replace />;

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const bothFilled = form.password.length > 0 && form.password_confirm.length > 0;
  const passwordsMatch = bothFilled && form.password === form.password_confirm;
  const passwordsMismatch = bothFilled && form.password !== form.password_confirm;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorToast(null);

    if (form.password !== form.password_confirm) {
      return;
    }

    setLoading(true);
    try {
      await register(form);
      navigate('/login', {
        replace: true,
        state: { registrationSuccess: true },
      });
    } catch (err) {
      setErrorToast({
        title: 'Registration Failed',
        message: parseApiError(err),
      });
      setForm(clearPasswords);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {errorToast && (
        <Toast
          variant="error"
          title={errorToast.title}
          message={errorToast.message}
          onDismiss={() => setErrorToast(null)}
          position="bottom"
        />
      )}

      <PatientAuthShell
        wide
        cardLeft
        heading="Barnabas Dental"
        copy="New here? Write your name once — your molars will thank you for years."
        title="Sign up"
      >
        <form onSubmit={handleSubmit}>
          <PatientAuthField
            icon={FaUser}
            label="First Name"
            name="first_name"
            value={form.first_name}
            onChange={handleChange}
            autoComplete="given-name"
            disabled={loading}
          />

          <PatientAuthField
            icon={FaUser}
            label="Last Name"
            name="last_name"
            value={form.last_name}
            onChange={handleChange}
            autoComplete="family-name"
            disabled={loading}
          />

          <PatientAuthField
            icon={FaEnvelope}
            label="Email"
            name="email"
            type="email"
            value={form.email}
            onChange={handleChange}
            autoComplete="email"
            disabled={loading}
          />

          <div className="patient-auth-field">
            <label className="patient-auth-label" htmlFor="password">
              Password
            </label>
            <div className="patient-auth-input-wrap">
              <FaLock className="patient-auth-input-icon" aria-hidden />
              <PasswordInput
                id="password"
                name="password"
                value={form.password}
                onChange={handleChange}
                autoComplete="new-password"
                disabled={loading}
                variant="patient"
              />
            </div>
          </div>

          <div className="patient-auth-field">
            <label
              className={`patient-auth-label${passwordsMismatch ? ' patient-auth-label--invalid' : ''}`}
              htmlFor="password_confirm"
            >
              Confirm Password
            </label>
            <div className="patient-auth-input-wrap">
              <FaLock className="patient-auth-input-icon" aria-hidden />
              <PasswordInput
                id="password_confirm"
                name="password_confirm"
                value={form.password_confirm}
                onChange={handleChange}
                autoComplete="new-password"
                disabled={loading}
                variant="patient"
                matched={passwordsMatch}
                invalid={passwordsMismatch}
                describedBy={passwordsMismatch ? 'password_confirm-error' : undefined}
                className={
                  passwordsMismatch
                    ? 'patient-auth-input--invalid'
                    : passwordsMatch
                      ? 'patient-auth-input--valid'
                      : ''
                }
              />
            </div>
            {passwordsMismatch && (
              <p id="password_confirm-error" className="patient-auth-field-error" role="alert">
                It looks like the passwords do not match. Please try again.
              </p>
            )}
          </div>

          <PatientAuthButton loading={loading} icon={FaUserPlus} disabled={loading}>
            {loading ? 'Creating Account...' : 'Create Account'}
          </PatientAuthButton>

          <p className="patient-auth-privacy">
            By creating an account, you agree that Barnabas Dental Clinic may store your
            registration details to manage appointments and billing, in line with the
            Philippine Data Privacy Act of 2012 (RA 10173). We limit access to authorized
            clinic staff only.
          </p>
        </form>

        <PatientAuthDivider />
        <p className="patient-auth-switch">
          Already have an account? <Link to="/login">Patient login</Link>
        </p>
        <Link to="/" className="patient-auth-back">
          ← Back to home
        </Link>
      </PatientAuthShell>
    </>
  );
}
