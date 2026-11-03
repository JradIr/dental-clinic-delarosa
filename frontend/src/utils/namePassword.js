export const NAME_LETTERS_ERROR = 'Use letters only. No numbers.';
export const PASSWORD_SPACE_ERROR = 'Password cannot contain spaces.';

const NAME_PATTERN = /^[\p{L} '\u2018\u2019.\-]+$/u;

export function personNameError(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return '';
  if (/\d/.test(trimmed) || !NAME_PATTERN.test(trimmed)) {
    return NAME_LETTERS_ERROR;
  }
  return '';
}

export function passwordWhitespaceError(value) {
  if (value == null || value === '') return '';
  return /\s/.test(value) ? PASSWORD_SPACE_ERROR : '';
}
