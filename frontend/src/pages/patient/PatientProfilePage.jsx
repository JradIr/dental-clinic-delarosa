import { useState } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import AlertBanner from '../../components/common/AlertBanner';
import ErrorMessage from '../../components/common/ErrorMessage';
import AvatarUploadSection from '../../components/profile/AvatarUploadSection';
import ProfileCompletionBanner from '../../components/patient/ProfileCompletionBanner';
import { ProfileSkeleton } from '../../components/patient/PatientSkeletons';
import { authService } from '../../services';
import { useAuth } from '../../hooks/useAuth';
import { parseApiError } from '../../utils/formatters';
import MedicalFilesSection from '../../components/patient/MedicalFilesSection';
import PatientInformationRecordForm from '../../components/patient/PatientInformationRecordForm';
import InformedConsentForm from '../../components/patient/InformedConsentForm';
import {
  birthDateError,
  getMissingProfileFields,
  minBirthIso,
  needsProfileCompletion,
  SEX_OPTIONS,
  todayIso,
} from '../../utils/patientDemographics';
import { normalizePhMobile, PH_MOBILE_HINT, PH_MOBILE_PLACEHOLDER, phMobileError } from '../../utils/phone';
import { phoneInputProps, sanitizePhoneInput } from '../../utils/numericInput';
import PasswordRules from '../../components/common/PasswordRules';
import {
  passwordRequirementsError,
  passwordWhitespaceError,
  personNameError,
  personNameInputProps,
  sanitizePersonNameInput,
} from '../../utils/namePassword';
import { ButtonPending } from '../../components/common/LoadingSpinner';

const TABS = [
  { id: 'profile', label: 'Profile' },
  { id: 'medical', label: 'Medical record' },
  { id: 'documents', label: 'Documents' },
  { id: 'account', label: 'Account' },
];

const MISSING_FIELD_CLASS = 'border-red-400 ring-1 ring-red-300';

function RequiredBadge() {
  return <span className="text-xs font-medium text-red-600">Required</span>;
}

function SectionFeedback({ message, error, onDismissMessage }) {
  return (
    <>
      {message && <AlertBanner message={message} onDismiss={onDismissMessage} />}
      <ErrorMessage message={error} />
    </>
  );
}

function ProfileDetailsForm({ user, refreshUser }) {
  const [form, setForm] = useState({
    first_name: user.first_name || '',
    last_name: user.last_name || '',
    phone: user.phone || '',
    date_of_birth: user.date_of_birth || '',
    sex: user.sex || '',
    address: user.address || '',
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    const nameErr = personNameError(form.first_name) || personNameError(form.last_name);
    if (nameErr) {
      setError(nameErr);
      return;
    }
    const phoneErr = phMobileError(form.phone, { required: true });
    if (phoneErr) {
      setError(phoneErr);
      return;
    }
    const dobErr = birthDateError(form.date_of_birth, { required: true });
    if (dobErr) {
      setError(dobErr);
      return;
    }
    setSaving(true);
    try {
      await authService.updateMe({
        ...form,
        phone: normalizePhMobile(form.phone),
        date_of_birth: form.date_of_birth || null,
      });
      await refreshUser();
      setMessage('Profile updated.');
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const missingFields = new Set(
    getMissingProfileFields({
      ...user,
      first_name: form.first_name,
      last_name: form.last_name,
      phone: form.phone,
      date_of_birth: form.date_of_birth,
    })
  );

  return (
    <form className="card space-y-4" onSubmit={handleSubmit}>
      <h3 className="font-semibold text-clinic-heading">Personal information</h3>
      <p className="text-sm text-clinic-subtle">
        Phone and date of birth are required before you can book appointments.
        Add your first and last name too if they are missing.
      </p>
      <SectionFeedback message={message} error={error} onDismissMessage={() => setMessage('')} />
      {['first_name', 'last_name'].map((field) => {
        const nameErr = personNameError(form[field]);
        return (
          <label key={field} className="label">
            <span className="flex items-center gap-2">
              {field.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
              {missingFields.has(field) && <RequiredBadge />}
            </span>
            <input
              className={`input ${missingFields.has(field) ? MISSING_FIELD_CLASS : ''}`}
              value={form[field]}
              {...personNameInputProps()}
              onChange={(e) =>
                setForm((p) => ({ ...p, [field]: sanitizePersonNameInput(e.target.value) }))
              }
              onInput={(e) =>
                setForm((p) => ({ ...p, [field]: sanitizePersonNameInput(e.target.value) }))
              }
              required
              disabled={saving}
            />
            {nameErr ? <span className="mt-1 block text-xs text-red-600">{nameErr}</span> : null}
          </label>
        );
      })}
      <label className="label">
        <span className="flex items-center gap-2">
          Phone
          {missingFields.has('phone') && <RequiredBadge />}
        </span>
        <input
          className={`input ${missingFields.has('phone') ? MISSING_FIELD_CLASS : ''}`}
          {...phoneInputProps()}
          autoComplete="tel"
          placeholder={PH_MOBILE_PLACEHOLDER}
          value={form.phone}
          onChange={(e) => setForm((p) => ({ ...p, phone: sanitizePhoneInput(e.target.value) }))}
          required
          disabled={saving}
        />
        <span className="mt-1 block text-xs text-clinic-subtle">
          {PH_MOBILE_HINT}. Prefer a number linked to your GCash account for payments and refunds.
        </span>
      </label>
      <p className="text-sm text-clinic-subtle">Email: {user.email}</p>
      <label className="label">
        <span className="flex items-center gap-2">
          Date of birth
          {missingFields.has('date_of_birth') && <RequiredBadge />}
        </span>
        <input
          className={`input ${missingFields.has('date_of_birth') ? MISSING_FIELD_CLASS : ''}`}
          type="date"
          min={minBirthIso()}
          max={todayIso()}
          value={form.date_of_birth}
          onChange={(e) => setForm((p) => ({ ...p, date_of_birth: e.target.value }))}
          required
          disabled={saving}
        />
      </label>
      {user.age != null && user.age >= 0 && (
        <p className="text-sm text-clinic-body">Age: {user.age} years</p>
      )}
      <label className="label">
        Sex
        <select
          className="input"
          value={form.sex}
          onChange={(e) => setForm((p) => ({ ...p, sex: e.target.value }))}
          disabled={saving}
        >
          {SEX_OPTIONS.map((opt) => (
            <option key={opt.value || 'blank'} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </label>
      <label className="label">
        Address
        <textarea
          className="input min-h-[72px]"
          value={form.address}
          onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
          placeholder="Street, city, province..."
          disabled={saving}
        />
      </label>
      <button type="submit" className="btn-primary" disabled={saving}>
        <ButtonPending pending={saving} pendingLabel="Saving…">
          Save personal info
        </ButtonPending>
      </button>
    </form>
  );
}

export default function PatientProfilePage() {
  const { user, refreshUser, changePassword } = useAuth();
  const [tab, setTab] = useState('profile');
  const [avatarMessage, setAvatarMessage] = useState('');
  const [avatarError, setAvatarError] = useState('');

  const [passwordForm, setPasswordForm] = useState({
    current_password: '',
    new_password: '',
    new_password_confirm: '',
  });
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordMessage('');
    if (passwordForm.new_password !== passwordForm.new_password_confirm) {
      setPasswordError('New passwords do not match.');
      return;
    }
    const ruleError =
      passwordRequirementsError(passwordForm.new_password) ||
      passwordWhitespaceError(passwordForm.new_password_confirm);
    if (ruleError) {
      setPasswordError(ruleError);
      return;
    }
    setPasswordSaving(true);
    try {
      await changePassword(passwordForm);
      setPasswordMessage('Password changed successfully.');
      setPasswordForm({ current_password: '', new_password: '', new_password_confirm: '' });
    } catch (err) {
      setPasswordError(parseApiError(err));
    } finally {
      setPasswordSaving(false);
    }
  };

  if (!user) {
    return <ProfileSkeleton />;
  }

  return (
    <div className="patient-page">
      <PageHeader
        kicker="Account"
        title="Profile"
        subtitle="Personal and medical details"
      />

      {needsProfileCompletion(user) && (
        <div className="dash-alerts">
          <ProfileCompletionBanner user={user} />
        </div>
      )}

      <section>
        <div className="patient-tabs -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0 [scrollbar-width:thin]">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`patient-tabs__btn shrink-0 ${tab === t.id ? 'is-active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="mt-6">
      {tab === 'profile' && (
        <div className="patient-page-stack">
          <div className="card space-y-3">
            <SectionFeedback
              message={avatarMessage}
              error={avatarError}
              onDismissMessage={() => setAvatarMessage('')}
            />
            <AvatarUploadSection
              user={user}
              onUpdated={refreshUser}
              onMessage={setAvatarMessage}
              onError={setAvatarError}
            />
          </div>
          <ProfileDetailsForm user={user} refreshUser={refreshUser} />
        </div>
      )}

      {tab === 'medical' && (
        <PatientInformationRecordForm user={user} refreshUser={refreshUser} />
      )}

      {tab === 'documents' && (
        <div className="patient-page-stack">
          <MedicalFilesSection />
          <InformedConsentForm user={user} />
        </div>
      )}

      {tab === 'account' && (
        <form className="card space-y-4" onSubmit={handlePasswordSubmit}>
          <h3 className="font-semibold text-clinic-heading">Change password</h3>
          <p className="text-sm text-clinic-subtle">
            Email: {user.email}
          </p>
          <SectionFeedback
            message={passwordMessage}
            error={passwordError}
            onDismissMessage={() => setPasswordMessage('')}
          />
          {['current_password', 'new_password', 'new_password_confirm'].map((field) => {
            const spaceError =
              field === 'current_password' ? '' : passwordWhitespaceError(passwordForm[field]);
            return (
              <label key={field} className="label capitalize">
                {field.replace(/_/g, ' ')}
                <input
                  className="input"
                  type="password"
                  value={passwordForm[field]}
                  onChange={(e) => setPasswordForm((p) => ({ ...p, [field]: e.target.value }))}
                  required
                  disabled={passwordSaving}
                />
                {field === 'new_password' ? (
                  <PasswordRules password={passwordForm.new_password} />
                ) : null}
                {spaceError && field !== 'new_password' ? (
                  <span className="mt-1 block text-xs text-red-600">{spaceError}</span>
                ) : null}
              </label>
            );
          })}
          <button type="submit" className="btn-primary" disabled={passwordSaving}>
            {passwordSaving ? 'Updating…' : 'Update password'}
          </button>
        </form>
      )}

        </div>
      </section>

      <p className="text-sm text-clinic-subtle">
        Need help? <Link to="/patient/dashboard" className="text-clinic-500">Return to dashboard</Link>
      </p>
    </div>
  );
}
