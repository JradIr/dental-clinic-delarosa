export const NAME_LETTERS_ERROR = 'Use letters only. No numbers.';
export const NAME_LENGTH_ERROR = 'Use 50 characters or fewer.';
export const NAME_MAX_LENGTH = 50;
export const PASSWORD_SPACE_ERROR = 'Password cannot contain spaces.';

const NAME_PATTERN = /^[\p{L} '\u2018\u2019.\-]+$/u;

export function personNameError(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return '';
  if (/\d/.test(trimmed) || !NAME_PATTERN.test(trimmed)) {
    return NAME_LETTERS_ERROR;
  }
  if (trimmed.length > NAME_MAX_LENGTH) {
    return NAME_LENGTH_ERROR;
  }
  return '';
}

export function passwordWhitespaceError(value) {
  if (value == null || value === '') return '';
  return /\s/.test(value) ? PASSWORD_SPACE_ERROR : '';
}
