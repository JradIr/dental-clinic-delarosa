import { useState } from 'react';
import AlertBanner from '../common/AlertBanner';
import ErrorMessage from '../common/ErrorMessage';
import { authService } from '../../services';
import {
  MEDICAL_CONDITIONS,
  MEDICAL_QUESTIONS,
  emptyIntake,
} from '../../config/patientIntake';
import { parseApiError } from '../../utils/formatters';
import { normalizePhMobile, PH_MOBILE_PLACEHOLDER, phMobileError } from '../../utils/phone';
import { phoneInputProps, sanitizePhoneInput } from '../../utils/numericInput';
import { ButtonPending } from '../common/LoadingSpinner';

function YesNoField({ value, onChange, name, disabled }) {
  return (
    <div className="flex gap-3">
      {['yes', 'no'].map((opt) => (
        <label key={opt} className="flex items-center gap-1 text-sm capitalize">
          <input
            type="radio"
            name={name}
            value={opt}
            checked={value === opt}
            onChange={() => onChange(opt)}
            disabled={disabled}
          />
          {opt}
        </label>
      ))}
    </div>
  );
}

export default function PatientInformationRecordForm({ user, refreshUser }) {
  const intake = { ...emptyIntake(), ...(user.patient_intake || {}) };
  const [form, setForm] = useState({
    medical_history: user.medical_history || '',
    allergies: user.allergies || '',
    emergency_contact_name: user.emergency_contact_name || '',
    emergency_contact_phone: user.emergency_contact_phone || '',
    ...intake,
  });
  const [localError, setLocalError] = useState('');
  const [localMessage, setLocalMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const setQuestion = (key, value) => {
    setForm((p) => ({
      ...p,
      medical_questionnaire: { ...(p.medical_questionnaire || {}), [key]: value },
    }));
  };

  const toggleCondition = (key) => {
    setForm((p) => {
      const set = new Set(p.medical_conditions || []);
      if (set.has(key)) set.delete(key);
      else set.add(key);
      return { ...p, medical_conditions: [...set] };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');
    setLocalMessage('');
    const emergencyErr = phMobileError(form.emergency_contact_phone, { allowBlank: true });
    if (emergencyErr) {
      setLocalError(emergencyErr);
      return;
    }
    setSaving(true);
    try {
      const {
        medical_history,
        allergies,
        emergency_contact_name,
        emergency_contact_phone,
        ...intakeFields
      } = form;
      await authService.updateMe({
        medical_history,
        allergies,
        emergency_contact_name,
        emergency_contact_phone: emergency_contact_phone?.trim()
          ? normalizePhMobile(emergency_contact_phone)
          : '',
        patient_intake: intakeFields,
      });
      await refreshUser();
      setLocalMessage('Medical record saved.');
    } catch (err) {
      setLocalError(parseApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="card space-y-6" onSubmit={handleSubmit}>
      <div>
        <h3 className="font-semibold text-clinic-heading">Medical record</h3>
        <p className="text-sm text-clinic-subtle">
          Complete your clinic medical chart — history, questionnaire, and conditions in one place.
        </p>
      </div>

      <ErrorMessage message={localError} />
      {localMessage && <AlertBanner message={localMessage} onDismiss={() => setLocalMessage('')} />}

      <div className="space-y-4">
        <h4 className="text-sm font-semibold text-clinic-heading">Medical history & emergency contact</h4>
        <label className="label">
          Medical history
          <textarea
            className="input min-h-[80px]"
            value={form.medical_history}
            onChange={(e) => setForm((p) => ({ ...p, medical_history: e.target.value }))}
            placeholder="Past conditions, surgeries, ongoing treatments..."
            disabled={saving}
          />
        </label>
        <label className="label">
          Allergies
          <textarea
            className="input min-h-[60px]"
            value={form.allergies}
            onChange={(e) => setForm((p) => ({ ...p, allergies: e.target.value }))}
            placeholder="Drug allergies, latex, etc."
            disabled={saving}
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="label">
            Emergency contact name
            <input
              className="input"
              value={form.emergency_contact_name}
              onChange={(e) => setForm((p) => ({ ...p, emergency_contact_name: e.target.value }))}
              disabled={saving}
            />
          </label>
          <label className="label">
            Emergency contact phone
            <input
              className="input"
              {...phoneInputProps()}
              placeholder={PH_MOBILE_PLACEHOLDER}
              value={form.emergency_contact_phone}
              onChange={(e) => setForm((p) => ({
                ...p,
                emergency_contact_phone: sanitizePhoneInput(e.target.value),
              }))}
              disabled={saving}
            />
          </label>
        </div>
      </div>

      <div className="space-y-4 border-t border-slate-100 pt-4">
        <h4 className="text-sm font-semibold text-clinic-heading">Patient information</h4>
        <div className="grid gap-4 sm:grid-cols-2">
          {[
            ['nickname', 'Nickname'],
            ['religion', 'Religion'],
            ['nationality', 'Nationality'],
            ['occupation', 'Occupation'],
            ['dental_insurance', 'Dental insurance'],
            ['office_no', 'Office no.'],
            ['parent_guardian_name', "Parent/guardian's name"],
            ['referral_source', 'Referral source'],
            ['blood_type', 'Blood type'],
            ['previous_physician', 'Previous physician (Dr.)'],
            ['last_dental_visit', 'Last dental visit'],
            ['physician_name', 'Physician name (Dr.)'],
            ['physician_specialty', 'Physician specialty'],
            ['physician_office', 'Physician office no.'],
          ].map(([field, label]) => (
            <label key={field} className="label">
              {label}
              <input
                className="input"
                value={form[field] || ''}
                onChange={(e) => setForm((p) => ({ ...p, [field]: e.target.value }))}
                disabled={saving}
              />
            </label>
          ))}
          <label className="label sm:col-span-2">
            Reason for consultation
            <textarea
              className="input min-h-[60px]"
              value={form.reason_for_consultation || ''}
              onChange={(e) => setForm((p) => ({ ...p, reason_for_consultation: e.target.value }))}
              disabled={saving}
            />
          </label>
          <label className="label sm:col-span-2">
            Dental history
            <textarea
              className="input min-h-[60px]"
              value={form.dental_history || ''}
              onChange={(e) => setForm((p) => ({ ...p, dental_history: e.target.value }))}
              disabled={saving}
            />
          </label>
        </div>
      </div>

      <div className="space-y-4 border-t border-slate-100 pt-4">
        <h4 className="text-sm font-semibold text-clinic-heading">Medical questionnaire</h4>
        {MEDICAL_QUESTIONS.map((q) => (
          <div key={q.key} className="clinical-muted-surface space-y-2 rounded-lg p-3">
            <p className="text-sm text-clinic-body">{q.label}</p>
            <YesNoField
              name={q.key}
              value={form.medical_questionnaire?.[q.key] || ''}
              onChange={(v) => setQuestion(q.key, v)}
              disabled={saving}
            />
            {q.detailKey && form.medical_questionnaire?.[q.key] === 'yes' && (
              <input
                className="input"
                placeholder={q.detailLabel}
                value={form.medical_questionnaire?.[q.detailKey] || ''}
                onChange={(e) => setQuestion(q.detailKey, e.target.value)}
                disabled={saving}
              />
            )}
          </div>
        ))}
      </div>

      <div className="space-y-3 border-t border-slate-100 pt-4">
        <h4 className="text-sm font-semibold text-clinic-heading">Medical conditions (check all that apply)</h4>
        <div className="grid gap-2 sm:grid-cols-2">
          {MEDICAL_CONDITIONS.map((c) => (
            <label key={c.key} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={(form.medical_conditions || []).includes(c.key)}
                onChange={() => toggleCondition(c.key)}
                disabled={saving}
              />
              {c.label}
            </label>
          ))}
        </div>
      </div>

      <button type="submit" className="btn-primary" disabled={saving}>
        <ButtonPending pending={saving} pendingLabel="Saving…">
          Save medical record
        </ButtonPending>
      </button>
    </form>
  );
}
