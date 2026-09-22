import { useState } from 'react';
import ErrorMessage from '../common/ErrorMessage';
import LoadingSpinner, { ButtonPending } from '../common/LoadingSpinner';
import { useMyDentistProfile, useUpdateMyDentistProfile } from '../../hooks/useDentists';
import { parseApiError } from '../../utils/formatters';
import { integerInputProps, sanitizeDigits } from '../../utils/numericInput';

export default function DentistProfileForm({ onMessage, onError }) {
  const profile = useMyDentistProfile(true);
  const update = useUpdateMyDentistProfile();
  const [form, setForm] = useState(null);

  const values = form ?? {
    title: profile.data?.title ?? 'Dr.',
    specialization: profile.data?.specialization ?? '',
    years_experience: profile.data?.years_experience ?? 0,
    bio: profile.data?.bio ?? '',
    schedule_summary: profile.data?.schedule_summary ?? '',
    is_visible: profile.data?.is_visible ?? true,
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    onError('');
    onMessage('');
    try {
      await update.mutateAsync({
        ...values,
        years_experience: Number(values.years_experience) || 0,
      });
      setForm(null);
      onMessage('Directory profile updated.');
    } catch (err) {
      onError(parseApiError(err));
    }
  };

  if (profile.isLoading) {
    return <LoadingSpinner label="Loading directory profile…" className="!py-8" />;
  }

  return (
    <form className="card space-y-4" onSubmit={handleSubmit}>
      <div>
        <h3 className="font-semibold text-clinic-heading">Public directory profile</h3>
        <p className="text-sm text-clinic-subtle">
          Shown to patients when they browse dentists and book appointments.
        </p>
      </div>
      <ErrorMessage message={profile.isError ? parseApiError(profile.error) : ''} />
      {[
        ['title', 'Title'],
        ['specialization', 'Specialization'],
        ['schedule_summary', 'Schedule summary'],
      ].map(([field, label]) => (
        <label key={field} className="label">
          {label}
          <input
            className="input"
            value={values[field]}
            onChange={(e) => setForm((p) => ({ ...(p ?? values), [field]: e.target.value }))}
          />
        </label>
      ))}
      <label className="label">
        Years of experience
        <input
          className="input"
          {...integerInputProps()}
          value={values.years_experience}
          onChange={(e) =>
            setForm((p) => ({
              ...(p ?? values),
              years_experience: sanitizeDigits(e.target.value),
            }))
          }
        />
      </label>
      <label className="label">
        Bio
        <textarea
          className="input"
          rows={4}
          value={values.bio}
          onChange={(e) => setForm((p) => ({ ...(p ?? values), bio: e.target.value }))}
        />
      </label>
      <label className="flex items-center gap-2 text-sm text-clinic-body">
        <input
          type="checkbox"
          checked={values.is_visible}
          onChange={(e) =>
            setForm((p) => ({ ...(p ?? values), is_visible: e.target.checked }))
          }
        />
        Show my profile in the patient directory
      </label>
      <button type="submit" className="btn-primary" disabled={update.isPending}>
        <ButtonPending pending={update.isPending} pendingLabel="Saving…">
          Save directory profile
        </ButtonPending>
      </button>
    </form>
  );
}
