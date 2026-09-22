import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import SignaturePad from '../common/SignaturePad';
import AlertBanner from '../common/AlertBanner';
import ErrorMessage from '../common/ErrorMessage';
import QueryState from '../common/QueryState';
import { clinicalService } from '../../services';
import {
  INFORMED_CONSENT_CLOSING,
  INFORMED_CONSENT_SECTIONS,
} from '../../config/patientIntake';
import { QUERY_KEYS } from '../../utils/constants';
import { formatDate, formatDateTime, parseApiError } from '../../utils/formatters';
import { ButtonPending } from '../common/LoadingSpinner';

function consentGenderLabel(sex) {
  if (sex === 'male') return 'M';
  if (sex === 'female') return 'F';
  return '—';
}

function ConsentDocumentBody() {
  return (
    <div className="space-y-4 text-sm leading-relaxed text-clinic-body">
      {INFORMED_CONSENT_SECTIONS.map((section) => (
        <div key={section.title}>
          <p className="font-bold uppercase tracking-wide text-clinic-heading">{section.title}:</p>
          <p className="mt-1">{section.text}</p>
        </div>
      ))}
      <p className="border-t border-slate-200 pt-4">{INFORMED_CONSENT_CLOSING}</p>
    </div>
  );
}

export default function InformedConsentForm({ user }) {
  const queryClient = useQueryClient();
  const [signerName, setSignerName] = useState(
    user?.full_name || `${user?.first_name || ''} ${user?.last_name || ''}`.trim()
  );
  const [guardianName, setGuardianName] = useState('');
  const [signature, setSignature] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  const [localError, setLocalError] = useState('');
  const [localMessage, setLocalMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const consent = useQuery({
    queryKey: QUERY_KEYS.myInformedConsent,
    queryFn: async () => {
      const { data } = await clinicalService.getMyInformedConsent();
      return data;
    },
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');
    setLocalMessage('');
    if (!acknowledged) {
      setLocalError('Please acknowledge that you have read the informed consent.');
      return;
    }
    if (!signature) {
      setLocalError('Please sign in the box below.');
      return;
    }
    setSubmitting(true);
    try {
      await clinicalService.signInformedConsent({
        signer_name: signerName.trim(),
        guardian_name: guardianName.trim(),
        patient_signature: signature,
      });
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.myInformedConsent });
      setLocalMessage('Informed consent signed successfully.');
    } catch (err) {
      setLocalError(parseApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <QueryState
      isLoading={consent.isLoading}
      isError={consent.isError}
      error={consent.error}
      onRetry={() => consent.refetch()}
    >
      {consent.data ? (
        <div className="card space-y-4">
          <div className="rounded-full border-2 border-clinic-heading px-6 py-2 text-center">
            <h3 className="text-lg font-bold tracking-wide text-clinic-heading">INFORMED CONSENT</h3>
          </div>
          <p className="text-sm text-emerald-700">
            Signed by {consent.data.signer_name} on {formatDateTime(consent.data.signed_at)}.
          </p>
          <div className="clinical-muted-surface max-h-[28rem] overflow-y-auto rounded-lg border p-4 [scrollbar-width:thin]">
            <ConsentDocumentBody />
          </div>
          {consent.data.patient_signature_url && (
            <div>
              <p className="text-xs font-medium uppercase text-clinic-muted">
                Patient / Parent / Guardian signature
              </p>
              <img
                src={consent.data.patient_signature_url}
                alt="Your signature"
                className="mt-2 max-h-24 rounded border border-slate-200 bg-white p-2"
              />
            </div>
          )}
        </div>
      ) : (
        <form className="card space-y-4" onSubmit={handleSubmit}>
          <div className="rounded-full border-2 border-clinic-heading px-6 py-2 text-center">
            <h3 className="text-lg font-bold tracking-wide text-clinic-heading">INFORMED CONSENT</h3>
          </div>

          {localMessage && <AlertBanner message={localMessage} onDismiss={() => setLocalMessage('')} />}
          <ErrorMessage message={localError} />

          <div className="grid gap-3 text-sm sm:grid-cols-[1fr_auto] sm:items-end">
            <label className="label">
              Patient / Parent / Guardian
              <input
                className="input"
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                required
              />
            </label>
            <label className="label sm:w-40">
              Date
              <input className="input" type="text" value={formatDate(new Date())} readOnly />
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="label text-sm">
              Gender: M/F
              <input className="input max-w-[6rem]" value={consentGenderLabel(user?.sex)} readOnly />
            </label>
            <label className="label text-sm">
              Parent / guardian name (if applicable)
              <input className="input" value={guardianName} onChange={(e) => setGuardianName(e.target.value)} />
            </label>
          </div>

          <div className="clinical-muted-surface max-h-[28rem] overflow-y-auto rounded-lg border p-4 [scrollbar-width:thin]">
            <ConsentDocumentBody />
          </div>

          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={acknowledged}
              onChange={(e) => setAcknowledged(e.target.checked)}
              className="mt-1"
            />
            I have read and understand the informed consent above.
          </label>

          <div className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-[1fr_auto] sm:items-end">
            <div>
              <p className="label mb-2">Patient / Parent / Guardian signature</p>
              <SignaturePad onChange={setSignature} />
            </div>
            <label className="label sm:w-40">
              Date
              <input className="input" type="text" value={formatDate(new Date())} readOnly />
            </label>
          </div>
          <p className="text-xs text-clinic-subtle">
            Dentist signature will be collected by clinic staff during your visit.
          </p>

          <button type="submit" className="btn-primary" disabled={submitting || consent.isFetching}>
            <ButtonPending pending={submitting} pendingLabel="Saving…">
              Sign informed consent
            </ButtonPending>
          </button>
        </form>
      )}
    </QueryState>
  );
}
