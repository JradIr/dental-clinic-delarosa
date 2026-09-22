/** Helpers so phone / money / integer inputs reject letters while typing. */

export function digitsOnly(value) {
  return String(value ?? '').replace(/\D/g, '');
}

/** Alias for integer / reference fields. */
export const sanitizeDigits = digitsOnly;

/** PH mobiles: digits and a single leading +. */
export function sanitizePhoneInput(value) {
  const raw = String(value ?? '');
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (ch >= '0' && ch <= '9') out += ch;
    else if (ch === '+' && out.length === 0) out += ch;
  }
  return out;
}

/** Non-negative decimal (money): digits + at most one `.`. */
export function sanitizeDecimalInput(value) {
  const raw = String(value ?? '');
  let out = '';
  let seenDot = false;
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (ch >= '0' && ch <= '9') out += ch;
    else if (ch === '.' && !seenDot) {
      out += ch;
      seenDot = true;
    }
  }
  return out;
}

/** Clock times like 09:00 — digits and at most one `:`. */
export function sanitizeTimeInput(value) {
  const raw = String(value ?? '');
  let out = '';
  let seenColon = false;
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (ch >= '0' && ch <= '9') out += ch;
    else if (ch === ':' && !seenColon) {
      out += ch;
      seenColon = true;
    }
  }
  return out;
}

/**
 * Block letter keys (and e/E/+/- for number fields) before they enter the field.
 * Paste is still cleaned by the matching sanitize* onChange handler.
 */
export function blockNonNumericKeys(event, { allowDecimal = false, allowPlus = false } = {}) {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const { key } = event;
  if (
    key === 'Backspace'
    || key === 'Delete'
    || key === 'Tab'
    || key === 'Escape'
    || key === 'Enter'
    || key === 'ArrowLeft'
    || key === 'ArrowRight'
    || key === 'ArrowUp'
    || key === 'ArrowDown'
    || key === 'Home'
    || key === 'End'
  ) {
    return;
  }
  if (key >= '0' && key <= '9') return;
  if (allowDecimal && key === '.') return;
  if (allowPlus && key === '+') return;
  event.preventDefault();
}

export function blockNonTimeKeys(event) {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const { key } = event;
  if (
    key === 'Backspace'
    || key === 'Delete'
    || key === 'Tab'
    || key === 'Escape'
    || key === 'Enter'
    || key === 'ArrowLeft'
    || key === 'ArrowRight'
    || key === 'ArrowUp'
    || key === 'ArrowDown'
    || key === 'Home'
    || key === 'End'
  ) {
    return;
  }
  if ((key >= '0' && key <= '9') || key === ':') return;
  event.preventDefault();
}

/** Props for phone / tel inputs. */
export function phoneInputProps() {
  return {
    type: 'tel',
    inputMode: 'numeric',
    autoComplete: 'tel',
    onKeyDown: (e) => blockNonNumericKeys(e, { allowPlus: true }),
  };
}

/** Props for integer-only inputs (counts, weeks, minutes). */
export function integerInputProps() {
  return {
    type: 'text',
    inputMode: 'numeric',
    pattern: '[0-9]*',
    onKeyDown: (e) => blockNonNumericKeys(e),
  };
}

/** Props for money / decimal inputs. */
export function decimalInputProps() {
  return {
    type: 'text',
    inputMode: 'decimal',
    onKeyDown: (e) => blockNonNumericKeys(e, { allowDecimal: true }),
  };
}
