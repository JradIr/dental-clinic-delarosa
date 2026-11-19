import PasswordInput from '../../common/PasswordInput';

export default function PatientAuthField({
  icon: Icon,
  label,
  name,
  type = 'text',
  value,
  onChange,
  required = true,
  autoComplete,
  disabled = false,
  showToggle = false,
  inputMode,
  maxLength,
  error = '',
  describedBy,
  onBeforeInput,
  onInput,
}) {
  const isPassword = type === 'password' || showToggle;
  const errorId = error ? `${name}-error` : undefined;

  return (
    <div className="patient-auth-field">
      <label className={`patient-auth-label${error ? ' patient-auth-label--invalid' : ''}`} htmlFor={name}>
        {label}
      </label>
      <div className="patient-auth-input-wrap">
        {Icon && <Icon className="patient-auth-input-icon" aria-hidden />}
        {isPassword ? (
          <PasswordInput
            id={name}
            name={name}
            value={value}
            onChange={onChange}
            required={required}
            autoComplete={autoComplete}
            disabled={disabled}
            variant="patient"
          />
        ) : (
          <input
            id={name}
            name={name}
            type={type}
            value={value}
            onChange={onChange}
            onBeforeInput={onBeforeInput}
            onInput={onInput}
            required={required}
            autoComplete={autoComplete}
            disabled={disabled}
            inputMode={inputMode}
            maxLength={maxLength}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={[describedBy, errorId].filter(Boolean).join(' ') || undefined}
            className={`patient-auth-input${error ? ' patient-auth-input--invalid' : ''}`}
          />
        )}
      </div>
      {error ? (
        <p id={errorId} className="patient-auth-field-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
