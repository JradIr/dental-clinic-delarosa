import { useEffect, useState } from 'react';
import ErrorMessage from '../common/ErrorMessage';
import { ButtonPending } from '../common/LoadingSpinner';
import { CancelAppointmentSummary } from '../appointments/CancellationReasonDisplay';
import { getCancellationFeeNotice } from '../../utils/cancellationBilling';
import {
  CANCELLATION_REASONS,
  CANCELLATION_REASON_OTHER,
} from '../../utils/cancellationReasons';

export default function CancelAppointmentModal({
  open,
  appointment,
  billingRecord,
  cancelHours,
  noShowFee,
  onClose,
  onConfirm,
  submitting,
  error,
  variant = 'patient',
}) {
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    if (!open) return;
    setReason('');
    setDetails('');
    setValidationError('');
  }, [open, appointment?.id]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose, submitting]);

  if (!open || !appointment) return null;

  const detailsRequired = reason === CANCELLATION_REASON_OTHER;
  const feeNotice = getCancellationFeeNotice({
    appointment,
    billingRecord,
    cancelHours,
    noShowFee,
    forStaff: variant === 'staff',
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setValidationError('');
    if (!reason) {
      setValidationError('Please select a reason for cancellation.');
      return;
    }
    if (detailsRequired && !details.trim()) {
      setValidationError('Please provide details when selecting Other.');
      return;
    }
    onConfirm({
      cancellation_reason: reason,
      cancellation_details: details.trim(),
    });
  };

  const isStaff = variant === 'staff';
  const patientWindowNotice = '';

  return (
    <div
      className={
        isStaff
          ? 'fixed inset-0 z-[70] flex items-end justify-center p-4 sm:items-center'
          : 'fixed inset-0 z-[70] flex items-end justify-center px-4 pt-4 pb-[calc(4.125rem+env(safe-area-inset-bottom,0px)+1rem)] lg:items-center lg:p-4'
      }
    >
      <button
        type="button"
        className="absolute inset-0 bg-black/50"
        onClick={submitting ? undefined : onClose}
        aria-label="Close"
        disabled={submitting}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cancel-appointment-title"
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
      >
        <h2 id="cancel-appointment-title" className="text-xl font-bold text-clinic-heading">
          {isStaff ? 'Cancel appointment (staff)' : 'Cancel appointment'}
        </h2>
        <p className="mt-1 text-sm text-clinic-subtle">
          {isStaff
            ? 'Record why this appointment is being cancelled. The patient will be notified.'
            : 'Tell the clinic why you are cancelling so they can assist you if needed.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <CancelAppointmentSummary appointment={appointment} />

          <label className="label">
            Reason for cancellation *
            <select
              className="input"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
              disabled={submitting}
            >
              <option value="">Select a reason…</option>
              {CANCELLATION_REASONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="label">
            Additional details {detailsRequired ? '*' : '(optional)'}
            <textarea
              className="input"
              rows={3}
              placeholder={
                detailsRequired
                  ? 'Please describe your reason…'
                  : 'Add more context if you would like…'
              }
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              required={detailsRequired}
              disabled={submitting}
            />
          </label>

          {patientWindowNotice ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
              {patientWindowNotice}
            </div>
          ) : null}
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
            {feeNotice}
          </div>

          <ErrorMessage message={validationError || error} />

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              className="btn-ghost"
              onClick={onClose}
              disabled={submitting}
            >
              Go back
            </button>
            <button type="submit" className="btn-cancel" disabled={submitting}>
              <ButtonPending pending={submitting} pendingLabel="Cancelling…" tone="outline">
                Confirm cancellation
              </ButtonPending>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
