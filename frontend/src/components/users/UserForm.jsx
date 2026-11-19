import ErrorMessage from '../common/ErrorMessage';
import { ButtonPending } from '../common/LoadingSpinner';
import { PH_MOBILE_HINT, PH_MOBILE_PLACEHOLDER } from '../../utils/phone';
import { phoneInputProps, sanitizePhoneInput } from '../../utils/numericInput';
import {
  isPersonNameField,
  personNameInputProps,
  sanitizePersonNameInput,
} from '../../utils/namePassword';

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
    if (isPersonNameField(e.target.name)) {
      e.target.value = sanitizePersonNameInput(e.target.value);
    }
    onChange(e);
  };

  return (
    <form className="card max-w-lg space-y-4" onSubmit={onSubmit}>
      <ErrorMessage message={error} />
      {fields.map((field) => (
        <label key={field.name} className="label">
          {field.label}
          <input
            className="input"
            name={field.name}
            type={field.type}
            {...(field.name === 'phone' ? phoneInputProps() : {})}
            {...(isPersonNameField(field.name) ? personNameInputProps() : {})}
            placeholder={field.name === 'phone' ? PH_MOBILE_PLACEHOLDER : undefined}
            value={form[field.name] || ''}
            onChange={handleChange}
            onInput={handleChange}
            required={field.required !== false}
          />
          {field.name === 'phone' && (
            <span className="mt-1 block text-xs text-clinic-subtle">{PH_MOBILE_HINT}</span>
          )}
        </label>
      ))}
      <button type="submit" className="btn-primary" disabled={loading}>
        <ButtonPending pending={loading} pendingLabel="Saving…">
          {submitLabel}
        </ButtonPending>
      </button>
    </form>
  );
}
