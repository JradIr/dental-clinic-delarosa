import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { FaEnvelope, FaLock, FaUser } from 'react-icons/fa';
import PatientAuthButton from '../../components/auth/patient/PatientAuthButton';
import PatientAuthDivider from '../../components/auth/patient/PatientAuthDivider';
import PatientAuthField from '../../components/auth/patient/PatientAuthField';
import PatientAuthShell from '../../components/auth/patient/PatientAuthShell';
import SignupOtpBoxes from '../../components/auth/patient/SignupOtpBoxes';
import PasswordInput from '../../components/common/PasswordInput';
import Toast from '../../components/common/Toast';
import { useAuth } from '../../hooks/useAuth';
import { authService } from '../../services';
import { parseApiError } from '../../utils/formatters';
import PasswordRules from '../../components/common/PasswordRules';
import { NAME_MAX_LENGTH, passwordRequirementsError, passwordWhitespaceError, personNameError } from '../../utils/namePassword';

const OTP_SECONDS = 10 * 60;
const RESEND_SECONDS = 60;

function clearPasswords(prev) {
  return { ...prev, password: '', password_confirm: '' };
}

function formatCountdown(total) {
  const safe = Math.max(0, total);
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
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
  const [step, setStep] = useState('form');
  const [code, setCode] = useState('');
  const [otpError, setOtpError] = useState('');
  const [otpExpiresAt, setOtpExpiresAt] = useState(0);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [loading, setLoading] = useState(false);
  const [errorToast, setErrorToast] = useState(null);

  useEffect(() => {
    if (step !== 'otp') return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [step]);

  if (isAuthenticated) return <Navigate to="/patient/dashboard" replace />;

  const handleChange = (e) => {
    const { name, value } = e.target;
    let next = value;
    if (name === 'first_name' || name === 'last_name') {
      next = String(next).replace(/\d/g, '').slice(0, NAME_MAX_LENGTH);
    }
    setForm((prev) => ({ ...prev, [name]: next }));
  };

  const bothFilled = form.password.length > 0 && form.password_confirm.length > 0;
  const passwordsMatch = bothFilled && form.password === form.password_confirm;
  const passwordsMismatch = bothFilled && form.password !== form.password_confirm;
  const firstNameError = personNameError(form.first_name);
  const lastNameError = personNameError(form.last_name);
  const passwordSpaceError = passwordWhitespaceError(form.password);
  const confirmSpaceError = passwordWhitespaceError(form.password_confirm);
  const remaining = Math.max(0, Math.ceil((otpExpiresAt - now) / 1000));
  const resendWait = Math.max(0, Math.ceil((resendAt - now) / 1000));
  const codeExpired = step === 'otp' && remaining <= 0;

  const startOtpTimers = () => {
    const stamp = Date.now();
    setOtpExpiresAt(stamp + OTP_SECONDS * 1000);
    setResendAt(stamp + RESEND_SECONDS * 1000);
    setNow(stamp);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorToast(null);

    if (form.password !== form.password_confirm) {
      return;
    }
    if (
      firstNameError ||
      lastNameError ||
      passwordSpaceError ||
      confirmSpaceError ||
      passwordRequirementsError(form.password)
    ) {
      return;
    }

    setLoading(true);
    try {
      await register(form);
      setCode('');
      setOtpError('');
      startOtpTimers();
      setStep('otp');
      setForm(clearPasswords);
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

  const handleConfirmCode = async (e) => {
    e.preventDefault();
    setOtpError('');
    if (codeExpired) {
      setOtpError('This code has expired. Request a new code.');
      return;
    }
    setLoading(true);
    try {
      await authService.confirmSignupCode({ email: form.email, code });
      navigate('/login', {
        replace: true,
        state: { registrationSuccess: true },
      });
    } catch (err) {
      setOtpError(parseApiError(err) || 'That code is incorrect. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendWait > 0 || loading) return;
    setOtpError('');
    setLoading(true);
    try {
      await authService.resendSignupCode({ email: form.email });
      setCode('');
      startOtpTimers();
    } catch (err) {
      setOtpError(parseApiError(err) || 'Unable to send a new code right now.');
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
        copy={
          step === 'otp'
            ? 'Enter the 6-digit code we emailed you to finish creating your account.'
            : 'New here? Write your name once — your molars will thank you for years.'
        }
        title={step === 'otp' ? 'Confirm email' : 'Sign up'}
      >
        {step === 'otp' ? (
          <form onSubmit={handleConfirmCode}>
            {otpError && (
              <div className="patient-auth-alert patient-auth-alert--error" role="alert">
                {otpError}
              </div>
            )}
            <p className="patient-auth-privacy">
              We sent a code to <strong>{form.email}</strong>. This code expires in 10 minutes.
            </p>
            <SignupOtpBoxes
              value={code}
              onChange={setCode}
              disabled={loading}
              invalid={Boolean(otpError)}
            />
            <p className="patient-auth-privacy" role="status">
              {codeExpired
                ? 'This code has expired. Request a new code.'
                : `This code expires in ${formatCountdown(remaining)}.`}
            </p>
            <PatientAuthButton loading={loading} disabled={loading || codeExpired || code.length !== 6}>
              {loading ? 'Checking…' : 'Confirm code'}
            </PatientAuthButton>
            <button
              type="button"
              className="patient-auth-back"
              onClick={handleResend}
              disabled={loading || resendWait > 0}
            >
              {resendWait > 0 ? `Resend code in ${resendWait}s` : 'Resend code'}
            </button>
            <PatientAuthDivider />
            <p className="patient-auth-switch">
              Already have an account? <Link to="/login">Sign In</Link>
            </p>
          </form>
        ) : (
          <>
            <form onSubmit={handleSubmit}>
              <PatientAuthField
                icon={FaUser}
                label="First Name"
                name="first_name"
                value={form.first_name}
                onChange={handleChange}
                autoComplete="given-name"
                maxLength={50}
                disabled={loading}
                error={firstNameError}
              />

              <PatientAuthField
                icon={FaUser}
                label="Last Name"
                name="last_name"
                value={form.last_name}
                onChange={handleChange}
                autoComplete="family-name"
                maxLength={50}
                disabled={loading}
                error={lastNameError}
              />

              <PatientAuthField
                icon={FaEnvelope}
                label="Email"
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
                autoComplete="email"
                placeholder="name@gmail.com"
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
                    invalid={Boolean(passwordSpaceError)}
                    describedBy={passwordSpaceError ? 'password-space-error' : undefined}
                  />
                </div>
                {passwordSpaceError ? (
                  <p id="password-space-error" className="patient-auth-field-error" role="alert">
                    {passwordSpaceError}
                  </p>
                ) : null}
                <PasswordRules password={form.password} />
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
                    invalid={Boolean(confirmSpaceError) || passwordsMismatch}
                    describedBy={
                      confirmSpaceError || passwordsMismatch ? 'password_confirm-error' : undefined
                    }
                    className={
                      confirmSpaceError || passwordsMismatch
                        ? 'patient-auth-input--invalid'
                        : passwordsMatch
                          ? 'patient-auth-input--valid'
                          : ''
                    }
                  />
                </div>
                {confirmSpaceError ? (
                  <p id="password_confirm-error" className="patient-auth-field-error" role="alert">
                    {confirmSpaceError}
                  </p>
                ) : passwordsMismatch ? (
                  <p id="password_confirm-error" className="patient-auth-field-error" role="alert">
                    It looks like the passwords do not match. Please try again.
                  </p>
                ) : null}
              </div>

              <PatientAuthButton loading={loading} disabled={loading}>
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
              Already have an account? <Link to="/login">Sign In</Link>
            </p>
            <Link to="/" className="patient-auth-back">
              ← Back to home
            </Link>
          </>
        )}
      </PatientAuthShell>
    </>
  );
}
