import { useRef } from 'react';

const BOXES = 6;

export default function SignupOtpBoxes({ value, onChange, disabled = false, invalid = false }) {
  const digits = Array.from({ length: BOXES }, (_, i) => (value || '')[i] || '');
  const refs = useRef([]);

  const emit = (nextDigits) => {
    onChange(nextDigits.join('').replace(/\D/g, '').slice(0, BOXES));
  };

  const focusBox = (index) => {
    const safe = Math.max(0, Math.min(BOXES - 1, index));
    refs.current[safe]?.focus();
    refs.current[safe]?.select?.();
  };

  const handleChange = (index, event) => {
    const raw = event.target.value.replace(/\D/g, '');
    if (!raw) {
      const next = [...digits];
      next[index] = '';
      emit(next);
      return;
    }
    if (raw.length > 1) {
      const next = [...digits];
      raw.split('').forEach((ch, offset) => {
        if (index + offset < BOXES) next[index + offset] = ch;
      });
      emit(next);
      focusBox(Math.min(index + raw.length, BOXES) - 1);
      return;
    }
    const next = [...digits];
    next[index] = raw;
    emit(next);
    if (index < BOXES - 1) focusBox(index + 1);
  };

  const handleKeyDown = (index, event) => {
    if (event.key === 'Backspace') {
      event.preventDefault();
      if (digits[index]) {
        const next = [...digits];
        next[index] = '';
        emit(next);
      } else if (index > 0) {
        const next = [...digits];
        next[index - 1] = '';
        emit(next);
        focusBox(index - 1);
      }
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      focusBox(index - 1);
      return;
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      focusBox(index + 1);
    }
  };

  const handlePaste = (event) => {
    event.preventDefault();
    const pasted = (event.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, BOXES);
    if (!pasted) return;
    onChange(pasted);
    focusBox(pasted.length - 1);
  };

  return (
    <div className="patient-auth-otp-row flex w-full justify-center gap-2 sm:gap-3" role="group" aria-label="6-digit code">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            refs.current[index] = el;
          }}
          className={`patient-auth-otp-box${invalid ? ' patient-auth-otp-box--invalid' : ''}`}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={1}
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${index + 1} of ${BOXES}`}
          value={digit}
          onChange={(event) => handleChange(index, event)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onPaste={handlePaste}
          onFocus={(event) => event.target.select()}
          disabled={disabled}
        />
      ))}
    </div>
  );
}
