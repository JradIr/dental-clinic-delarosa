import { isValidPhMobile } from './phone';

export function needsEmailVerification(_user) {
  // Email verification is optional and never blocks booking.
  return false;
}

export const PROFILE_BOOKING_FIELDS = ['first_name', 'last_name', 'phone', 'date_of_birth'];

const PROFILE_FIELD_LABELS = {
  first_name: 'first name',
  last_name: 'last name',
  phone: 'phone number',
  date_of_birth: 'date of birth',
};

function isProfileFieldEmpty(value) {
  return value == null || String(value).trim() === '';
}

export function getMissingProfileFields(user) {
  if (!user) return [];
  return PROFILE_BOOKING_FIELDS.filter((field) => {
    if (field === 'phone') {
      return !isValidPhMobile(user.phone, { allowBlank: false });
    }
    return isProfileFieldEmpty(user[field]);
  });
}

export function needsProfileCompletion(user) {
  return getMissingProfileFields(user).length > 0;
}

function isoDate(date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function todayIso() {
  return isoDate(new Date());
}

export function minBirthIso() {
  const earliest = new Date();
  earliest.setFullYear(earliest.getFullYear() - 120);
  return isoDate(earliest);
}

export function birthDateError(value, { required = false } = {}) {
  if (!value) return required ? 'Date of birth is required.' : '';
  if (value > todayIso()) return 'Date of birth cannot be after the current year.';
  if (value < minBirthIso()) return 'Date of birth is too far from the current year.';
  return '';
}

export function formatMissingProfileFields(user) {
  const labels = getMissingProfileFields(user).map(
    (field) => PROFILE_FIELD_LABELS[field] || field
  );
  if (labels.length === 0) return '';
  if (labels.length === 1) return labels[0];
  if (labels.length === 2) return `${labels[0]} and ${labels[1]}`;
  return `${labels.slice(0, -1).join(', ')}, and ${labels[labels.length - 1]}`;
}

export function isBookingBlocked(user) {
  return needsProfileCompletion(user);
}

export const SEX_OPTIONS = [
  { value: '', label: 'Prefer not to say' },
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'other', label: 'Other' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
];

export const CIVIL_STATUS_OPTIONS = [
  { value: '', label: 'Not specified' },
  { value: 'single', label: 'Single' },
  { value: 'married', label: 'Married' },
  { value: 'widowed', label: 'Widowed' },
  { value: 'separated', label: 'Separated' },
  { value: 'divorced', label: 'Divorced' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
];

export function formatSex(value) {
  return SEX_OPTIONS.find((o) => o.value === value)?.label || '—';
}

export function formatCivilStatus(value) {
  return CIVIL_STATUS_OPTIONS.find((o) => o.value === value)?.label || '—';
}
