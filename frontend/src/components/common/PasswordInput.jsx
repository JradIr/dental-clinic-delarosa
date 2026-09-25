import { useState } from 'react';
import { FiCheck, FiEye, FiEyeOff } from 'react-icons/fi';

const VARIANT_CLASSES = {
  patient: {
    input: 'patient-auth-input patient-auth-input--password',
    toggle: 'patient-auth-toggle',
  },
  admin: {
    input: 'admin-auth-input admin-auth-input--password',
    toggle: 'admin-auth-toggle',
  },
  receptionist: {
    input: 'receptionist-auth-input receptionist-auth-input--password',
    toggle: 'receptionist-auth-toggle',
  },
  dentist: {
    input: 'dentist-auth-input dentist-auth-input--password',
    toggle: 'dentist-auth-toggle',
  },
};

export default function PasswordInput({
  id,
  name,
  value,
  onChange,
  required = true,
  className = '',
  autoComplete,
  disabled = false,
  variant = 'default',
  matched = false,
  invalid = false,
  describedBy,
}) {
  const [visible, setVisible] = useState(false);
  const themed = VARIANT_CLASSES[variant];

  const inputClass = themed
    ? `${themed.input} ${className}`.trim()
    : `input w-full pr-10 ${className}`.trim();

  const toggleClass = themed
    ? themed.toggle
    : 'absolute inset-y-0 right-0 flex items-center px-3 text-clinic-subtle hover:text-clinic-body disabled:opacity-50';

  const iconClass = matched ? `${toggleClass} is-matched` : toggleClass;

  return (
    <div className="relative">
      <input
        id={id}
        name={name}
        className={inputClass}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        required={required}
        autoComplete={autoComplete}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
      />
      {matched ? (
        <span className={iconClass} role="img" aria-label="Passwords match">
          <FiCheck className="h-4 w-4" aria-hidden />
        </span>
      ) : (
        <button
          type="button"
          className={iconClass}
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          disabled={disabled}
        >
          {visible ? <FiEyeOff className="h-4 w-4" /> : <FiEye className="h-4 w-4" />}
        </button>
      )}
    </div>
  );
}
