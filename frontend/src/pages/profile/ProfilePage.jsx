import { useState } from 'react';
import { Link } from 'react-router-dom';
import ErrorMessage from '../../components/common/ErrorMessage';
import AvatarUploadSection from '../../components/profile/AvatarUploadSection';
import DentistProfileForm from '../../components/profile/DentistProfileForm';
import { authService } from '../../services';
import { useAuth } from '../../hooks/useAuth';
import { ROLES } from '../../utils/constants';
import { parseApiError } from '../../utils/formatters';
import { normalizePhMobile, PH_MOBILE_HINT, PH_MOBILE_PLACEHOLDER, phMobileError } from '../../utils/phone';
import { phoneInputProps, sanitizePhoneInput } from '../../utils/numericInput';
import PasswordRules from '../../components/common/PasswordRules';
import { passwordRequirementsError, passwordWhitespaceError, personNameError } from '../../utils/namePassword';
import { ButtonPending } from '../../components/common/LoadingSpinner';

function ProfileDetailsForm({ user, refreshUser, onMessage, onError }) {
  const [form, setForm] = useState({
    first_name: user.first_name || '',
    last_name: user.last_name || '',
    phone: user.phone || '',
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    onError('');
    onMessage('');
    const nameErr = personNameError(form.first_name) || personNameError(form.last_name);
    if (nameErr) {
      onError(nameErr);
      return;
    }
    const phoneErr = phMobileError(form.phone, { allowBlank: true });
    if (phoneErr) {
      onError(phoneErr);
      return;
    }
    setSaving(true);
    try {
      await authService.updateMe({
        ...form,
        phone: form.phone.trim() ? normalizePhMobile(form.phone) : '',
      });
      await refreshUser();
      onMessage('Profile updated.');
    } catch (err) {
      onError(parseApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="card space-y-4" onSubmit={handleSubmit}>
      <h3 className="font-semibold text-clinic-heading">Personal info</h3>
      {['first_name', 'last_name'].map((field) => {
        const nameErr = personNameError(form[field]);
        return (
          <label key={field} className="label">
            {field.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
            <input
              className="input"
              value={form[field]}
              onChange={(e) => setForm((p) => ({ ...p, [field]: e.target.value }))}
              maxLength={50}
              required
              disabled={saving}
            />
            {nameErr ? <span className="mt-1 block text-xs text-red-600">{nameErr}</span> : null}
          </label>
        );
      })}
      <label className="label">
        Phone
        <input
          className="input"
          {...phoneInputProps()}
          placeholder={PH_MOBILE_PLACEHOLDER}
          value={form.phone}
          onChange={(e) => setForm((p) => ({ ...p, phone: sanitizePhoneInput(e.target.value) }))}
          disabled={saving}
        />
        <span className="mt-1 block text-xs text-clinic-subtle">{PH_MOBILE_HINT}</span>
      </label>
      <p className="text-sm text-clinic-subtle">Email: {user.email}</p>
      <button type="submit" className="btn-primary" disabled={saving}>
        <ButtonPending pending={saving} pendingLabel="Saving…">
          Save profile
        </ButtonPending>
      </button>
    </form>
  );
}

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const isPatient = window.location.pathname.startsWith('/patient');

  const [passwordForm, setPasswordForm] = useState({
    current_password: '',
    new_password: '',
    new_password_confirm: '',
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    const ruleError =
      passwordRequirementsError(passwordForm.new_password) ||
      passwordWhitespaceError(passwordForm.new_password_confirm);
    if (ruleError) {
      setError(ruleError);
      return;
    }
    try {
      await authService.changePassword(passwordForm);
      setMessage('Password changed. Please log in again.');
      setPasswordForm({ current_password: '', new_password: '', new_password_confirm: '' });
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <h2 className="text-2xl font-bold text-clinic-heading">Profile</h2>
      {message && <div className="alert-success">{message}</div>}
      <ErrorMessage message={error} />

      {user && (
        <AvatarUploadSection
          user={user}
          onUpdated={refreshUser}
          onMessage={setMessage}
          onError={setError}
        />
      )}

      {user && user.role_slugs?.includes(ROLES.DENTIST) && (
        <DentistProfileForm onMessage={setMessage} onError={setError} />
      )}

      {user && (
        <ProfileDetailsForm
          key={user.id}
          user={user}
          refreshUser={refreshUser}
          onMessage={setMessage}
          onError={setError}
        />
      )}

      <form className="card space-y-4" onSubmit={handlePasswordSubmit}>
        <h3 className="font-semibold text-clinic-heading">Change password</h3>
        {['current_password', 'new_password', 'new_password_confirm'].map((field) => {
          const spaceError =
            field === 'current_password' ? '' : passwordWhitespaceError(passwordForm[field]);
          return (
            <label key={field} className="label">
              {field.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
              <input
                className="input"
                type="password"
                value={passwordForm[field]}
                onChange={(e) => setPasswordForm((p) => ({ ...p, [field]: e.target.value }))}
                required
              />
              {field === 'new_password' ? <PasswordRules password={passwordForm.new_password} /> : null}
              {spaceError && field !== 'new_password' ? (
                <span className="mt-1 block text-xs text-red-600">{spaceError}</span>
              ) : null}
            </label>
          );
        })}
        <button type="submit" className="btn-secondary">Change password</button>
      </form>

      {isPatient && (
        <p className="text-sm">
          <Link to="/patient/dashboard" className="text-clinic-500">← Back to dashboard</Link>
        </p>
      )}
    </div>
  );
}
