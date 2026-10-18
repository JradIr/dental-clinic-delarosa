import { useState } from 'react';
import ErrorMessage from '../common/ErrorMessage';
import { parseApiError } from '../../utils/formatters';
import {
  sanitizeDecimalInput,
  sanitizeDigits,
  blockNonNumericKeys,
} from '../../utils/numericInput';

function isIntegerField(name = '') {
  return /weeks|minutes|years|count|qty|quantity|interval/i.test(name);
}

function isNumericField(field) {
  return field.type === 'number' || /amount|price|fee|paid|charged|weeks|minutes|years/i.test(field.name || '');
}

export default function ClinicalRecordActions({
  record,
  fields,
  onUpdate,
  onDelete,
  canUpdate,
  canDelete,
}) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(() =>
    Object.fromEntries(fields.map((f) => [f.name, record[f.name] ?? '']))
  );
  const [error, setError] = useState('');

  const handleSave = async () => {
    setError('');
    try {
      await onUpdate(form);
      setEditing(false);
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this record?')) return;
    setError('');
    try {
      await onDelete();
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  if (editing) {
    return (
      <div className="space-y-2">
        {fields.map((f) => {
          const numeric = isNumericField(f);
          const integer = isIntegerField(f.name);
          if (f.type === 'textarea') {
            return (
              <textarea
                key={f.name}
                className="input min-h-28 w-full"
                rows={4}
                value={form[f.name]}
                onChange={(e) => setForm((prev) => ({ ...prev, [f.name]: e.target.value }))}
              />
            );
          }
          return (
            <input
              key={f.name}
              type={numeric ? 'text' : (f.type || 'text')}
              inputMode={numeric ? (integer ? 'numeric' : 'decimal') : undefined}
              className="input w-full"
              value={form[f.name]}
              onKeyDown={numeric
                ? (e) => blockNonNumericKeys(e, { allowDecimal: !integer })
                : undefined}
              onChange={(e) => {
                let next = e.target.value;
                if (numeric) {
                  next = integer ? sanitizeDigits(next) : sanitizeDecimalInput(next);
                }
                setForm((prev) => ({ ...prev, [f.name]: next }));
              }}
            />
          );
        })}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary btn-sm" onClick={handleSave}>
            Save
          </button>
          <button type="button" className="btn-ghost btn-sm" onClick={() => setEditing(false)}>
            Cancel
          </button>
        </div>
        <ErrorMessage message={error} />
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {canUpdate && (
        <button type="button" className="btn-outline btn-sm" onClick={() => setEditing(true)}>
          Edit
        </button>
      )}
      {canDelete && (
        <button type="button" className="btn-danger btn-sm" onClick={handleDelete}>
          Delete
        </button>
      )}
    </div>
  );
}
