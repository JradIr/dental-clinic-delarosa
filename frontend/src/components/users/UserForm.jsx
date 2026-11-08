import ErrorMessage from '../common/ErrorMessage';
import { ButtonPending } from '../common/LoadingSpinner';
import { PH_MOBILE_HINT, PH_MOBILE_PLACEHOLDER } from '../../utils/phone';
import { phoneInputProps, sanitizePhoneInput } from '../../utils/numericInput';
import PasswordRules from '../common/PasswordRules';
import { passwordWhitespaceError, personNameError } from '../../utils/namePassword';

export default function UserForm({ form, onChange, onSubmit, submitLabel, loading, error }) {
  const fields = [
    { name: 'first_name', label: 'First name', type: 'text' },
    { name: 'last_name', label: 'Last name', type: 'text' },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'phone', label: 'Phone', type: 'tel', required: false },
    { name: 'password', label: 'Password', type: 'password' },
    { name: 'password_confirm', label: 'Confirm password', type: 'password' },
  ];

  const handleChange = (e) => {
    if (e.target.name === 'phone') {
      e.target.value = sanitizePhoneInput(e.target.value);
    }
    onChange(e);
  };

  return (
    <form className="card max-w-lg space-y-4" onSubmit={onSubmit}>
      <ErrorMessage message={error} />
      {fields.map((field) => {
        const nameErr =
          field.name === 'first_name' || field.name === 'last_name'
            ? personNameError(form[field.name])
            : '';
        const spaceErr =
          field.name === 'password' || field.name === 'password_confirm'
            ? passwordWhitespaceError(form[field.name])
            : '';
        return (
          <label key={field.name} className="label">
            {field.label}
            <input
              className="input"
              name={field.name}
              type={field.type}
              {...(field.name === 'phone' ? phoneInputProps() : {})}
              placeholder={field.name === 'phone' ? PH_MOBILE_PLACEHOLDER : undefined}
              maxLength={
                field.name === 'first_name' || field.name === 'last_name' ? 50 : undefined
              }
              value={form[field.name] || ''}
              onChange={handleChange}
              required={field.required !== false}
            />
            {field.name === 'phone' && (
              <span className="mt-1 block text-xs text-clinic-subtle">{PH_MOBILE_HINT}</span>
            )}
            {nameErr ? <span className="mt-1 block text-xs text-red-600">{nameErr}</span> : null}
            {field.name === 'password' ? <PasswordRules password={form.password} /> : null}
            {spaceErr && field.name !== 'password' ? (
              <span className="mt-1 block text-xs text-red-600">{spaceErr}</span>
            ) : null}
          </label>
        );
      })}
      <button type="submit" className="btn-primary" disabled={loading}>
        <ButtonPending pending={loading} pendingLabel="Saving…">
          {submitLabel}
        </ButtonPending>
      </button>
    </form>
  );
}
