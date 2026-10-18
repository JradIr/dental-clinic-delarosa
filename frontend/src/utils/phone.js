/** Philippine mobile validation — keep in sync with backend users.phone_utils. */

import { digitsOnly, sanitizePhoneInput } from './numericInput';

export { sanitizePhoneInput };
export const PH_MOBILE_ERROR = 'Use a PH mobile starting with 09 or +63.';
export const PH_MOBILE_LENGTH_ERROR = 'Phone number is too long.';
export const PH_MOBILE_PLACEHOLDER = '09XX XXX XXXX';
export const PH_MOBILE_HINT = 'PH mobile: 09XXXXXXXXX or +639XXXXXXXXX';

/**
 * Normalize to 09XXXXXXXXX.
 * @returns {string} normalized number, or '' if blank
 * @throws {Error} when non-blank but invalid
 */
export function normalizePhMobile(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';

  const digits = digitsOnly(raw);
  if (digits.length > 12 || (digits.length > 11 && !digits.startsWith('63'))) {
    throw new Error(PH_MOBILE_LENGTH_ERROR);
  }
  if (digits.length === 12 && digits.startsWith('63') && digits[2] === '9') {
    return `0${digits.slice(2)}`;
  }
  if (digits.length === 11 && digits.startsWith('09')) {
    return digits;
  }
  throw new Error(PH_MOBILE_ERROR);
}

export function isValidPhMobile(value, { allowBlank = false } = {}) {
  try {
    const normalized = normalizePhMobile(value);
    if (!normalized) return allowBlank;
    return true;
  } catch {
    return false;
  }
}

/** @returns {string} error message, or '' if ok */
export function phMobileError(value, { required = false, allowBlank = !required } = {}) {
  const raw = String(value || '').trim();
  if (!raw) {
    return required ? 'Phone is required.' : '';
  }
  try {
    normalizePhMobile(raw);
    return '';
  } catch (err) {
    return err.message || PH_MOBILE_ERROR;
  }
}
