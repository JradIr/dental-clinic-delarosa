export const NAME_LETTERS_ERROR = 'Use letters only. No numbers.';
export const NAME_LENGTH_ERROR = 'Use 50 characters or fewer.';
export const NAME_MAX_LENGTH = 50;
export const PASSWORD_SPACE_ERROR = 'Password cannot contain spaces.';

const NAME_PATTERN = /^[\p{L} '\u2018\u2019.\-]+$/u;

export function isPersonNameField(name) {
  return name === 'first_name' || name === 'last_name';
}

/** Remove digits so they never appear in a name field. Keep letters, spaces, apostrophes, periods, hyphens. */
export function sanitizePersonNameInput(value) {
  return String(value ?? '').replace(/\d/g, '');
}

export function blockNameDigitBeforeInput(event) {
  if (event.data && /\d/.test(event.data)) event.preventDefault();
}

export function personNameInputProps({ maxLength = NAME_MAX_LENGTH } = {}) {
  return {
    type: 'text',
    inputMode: 'text',
    maxLength,
    onBeforeInput: blockNameDigitBeforeInput,
  };
}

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

export const PASSWORD_RULES = [
  { id: 'length', label: 'At least 8 characters', test: (value) => value.length >= 8 },
  { id: 'upper', label: 'One capital letter', test: (value) => /[A-Z]/.test(value) },
  { id: 'lower', label: 'One lowercase letter', test: (value) => /[a-z]/.test(value) },
  { id: 'number', label: 'One number', test: (value) => /\d/.test(value) },
  { id: 'symbol', label: 'One symbol', test: (value) => /[^A-Za-z0-9\s]/.test(value) },
  { id: 'spaces', label: 'No spaces', test: (value) => value.length > 0 && !/\s/.test(value) },
];

export function passwordRuleStates(value) {
  const text = String(value ?? '');
  return PASSWORD_RULES.map((rule) => ({
    id: rule.id,
    label: rule.label,
    met: rule.test(text),
  }));
}

export function passwordRequirementsError(value) {
  if (passwordRuleStates(value).every((rule) => rule.met)) return '';
  return 'Use 8 characters with a capital letter, a lowercase letter, a number, a symbol, and no spaces.';
}
